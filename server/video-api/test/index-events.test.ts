import { azureEventGridParser, createDefaultParsers, gcsPubSubParser, normalizedParser, s3Parser } from '../src/folder-index/events.js';
import { FolderScanner } from '../src/folder-index/folder-scanner.js';
import { StorageIndexAdmin } from '../src/folder-index/index-admin.js';
import { SqliteFolderIndex } from '../src/folder-index/sqlite-folder-index.js';
import { FakeStorage } from './fake-storage.js';

describe('event parsers', () => {
  it('normalized: reads { events } and rejects malformed ones', () => {
    expect(normalizedParser.parse({ events: [{ type: 'created', key: 'a/b.mp4', size: 7 }, { type: 'removed', key: 'a/c.mp4' }] }))
      .toEqual([{ type: 'created', key: 'a/b.mp4', size: 7 }, { type: 'removed', key: 'a/c.mp4' }]);
    expect(normalizedParser.parse({ events: [{ type: 'renamed', key: 'x' }] })).toBeNull();
    expect(normalizedParser.parse({ events: [{ type: 'created' }] })).toBeNull();
    expect(normalizedParser.parse([])).toBeNull();
    expect(normalizedParser.parse(null)).toBeNull();
  });

  it('s3 / MinIO: created and removed, URL-decoded keys, other events skipped', () => {
    const body = { Records: [
      { eventName: 's3:ObjectCreated:Put', s3: { object: { key: 'projects/My+Video%20%281%29.mp4', size: 1234 } } },
      { eventName: 's3:ObjectRemoved:Delete', s3: { object: { key: 'projects/old.mp4' } } },
      { eventName: 'ObjectCreated:CompleteMultipartUpload', s3: { object: { key: 'projects/aws.mp4' } } }, // AWS spelling, no s3: prefix
      { eventName: 's3:ObjectRestore:Completed', s3: { object: { key: 'projects/cold.mp4' } } },
    ] };
    expect(s3Parser.parse(body)).toEqual([
      { type: 'created', key: 'projects/My Video (1).mp4', size: 1234 },
      { type: 'removed', key: 'projects/old.mp4' },
      { type: 'created', key: 'projects/aws.mp4' },
    ]);
    expect(s3Parser.parse({ Records: [{ nope: 1 }] })).toBeNull();
    expect(s3Parser.parse({})).toBeNull();
  });

  it('azure event grid: BlobCreated and BlobDeleted keys from the subject, and the validation handshake', () => {
    const body = [
      { eventType: 'Microsoft.Storage.BlobCreated', subject: '/blobServices/default/containers/videos/blobs/projects/a b.mp4', data: { contentLength: 99 } },
      { eventType: 'Microsoft.Storage.BlobDeleted', subject: '/blobServices/default/containers/videos/blobs/projects/old.mp4', data: {} },
      { eventType: 'Microsoft.Storage.BlobTierChanged', subject: '/blobServices/default/containers/videos/blobs/projects/cold.mp4' },
    ];
    expect(azureEventGridParser.parse(body)).toEqual([{ type: 'created', key: 'projects/a b.mp4', size: 99 }, { type: 'removed', key: 'projects/old.mp4' }]);
    const hello = [{ eventType: 'Microsoft.EventGrid.SubscriptionValidationEvent', subject: '', data: { validationCode: 'abc123' } }];
    expect(azureEventGridParser.handshake!(hello)).toEqual({ validationResponse: 'abc123' });
    expect(azureEventGridParser.handshake!(body)).toBeNull();
    expect(azureEventGridParser.parse({})).toBeNull();
  });

  it('gcs pub/sub push: finalize and delete, metadata updates skipped', () => {
    const msg = (eventType: string) => ({ message: { attributes: { eventType, objectId: 'projects/a.mp4', bucketId: 'b' } }, subscription: 's' });
    expect(gcsPubSubParser.parse(msg('OBJECT_FINALIZE'))).toEqual([{ type: 'created', key: 'projects/a.mp4' }]);
    expect(gcsPubSubParser.parse(msg('OBJECT_DELETE'))).toEqual([{ type: 'removed', key: 'projects/a.mp4' }]);
    expect(gcsPubSubParser.parse(msg('OBJECT_METADATA_UPDATE'))).toEqual([]);
    expect(gcsPubSubParser.parse({ message: {} })).toBeNull();
  });

  it('the default set tells the formats apart', () => {
    const p = createDefaultParsers();
    expect(p.parse({ events: [{ type: 'created', key: 'a.mp4' }] })).toHaveLength(1);
    expect(p.parse({ Records: [{ eventName: 'ObjectCreated:Put', s3: { object: { key: 'a.mp4' } } }] })).toHaveLength(1);
    expect(p.parse({ unknown: true })).toBeNull();
  });
});

describe('StorageIndexAdmin', () => {
  function setup() {
    const storage = new FakeStorage(['f/1.mp4', 'f/2.mp4']);
    const index = new SqliteFolderIndex(':memory:');
    const scanner = new FolderScanner(storage, index);
    return { index, admin: new StorageIndexAdmin(createDefaultParsers(), index, scanner) };
  }
  const total = async (index: SqliteFolderIndex) => (await index.page('f/', { offset: 0, limit: 50 }))!.total;

  it('applies created and removed events to the index, and replaying them changes nothing', async () => {
    const { index, admin } = setup();
    await admin.rebuild('f/');
    const created = { events: [{ type: 'created', key: 'f/3.mp4' }] };
    expect(await admin.handleEvent(created)).toEqual({ kind: 'applied', applied: 1, ignored: 0 });
    expect(await admin.handleEvent(created)).toEqual({ kind: 'applied', applied: 1, ignored: 0 });
    expect(await total(index)).toBe(3);
    await admin.handleEvent({ events: [{ type: 'removed', key: 'f/1.mp4' }] });
    await admin.handleEvent({ events: [{ type: 'removed', key: 'f/1.mp4' }] });
    expect(await total(index)).toBe(2);
  });

  it('ignores files that are not videos (posters, segments)', async () => {
    const { index, admin } = setup();
    await admin.rebuild('f/');
    expect(await admin.handleEvent({ events: [{ type: 'created', key: 'f/poster.jpg' }, { type: 'created', key: 'f/seg1.ts.tmp' }] }))
      .toEqual({ kind: 'applied', applied: 0, ignored: 2 });
    expect(await total(index)).toBe(2);
  });

  it('returns the handshake reply, and flags bodies nobody recognises', async () => {
    const { admin } = setup();
    const hello = [{ eventType: 'Microsoft.EventGrid.SubscriptionValidationEvent', subject: '', data: { validationCode: 'zz' } }];
    expect(await admin.handleEvent(hello)).toEqual({ kind: 'handshake', reply: { validationResponse: 'zz' } });
    expect(await admin.handleEvent({ hello: 'world' })).toEqual({ kind: 'unrecognised' });
  });
});
