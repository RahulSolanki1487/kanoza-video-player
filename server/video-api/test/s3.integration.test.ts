import { CreateBucketCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { AdapterRegistry } from '../src/adapter-registry.js';
import { createS3Adapter } from '../src/adapters/s3.js';
import { createServer } from '../src/compose.js';
import { loadConfig } from '../src/config.js';
import { expectNumberedPaging } from './index-scenario.js';

// Needs an S3 emulator: `docker compose up -d s3`, then S3_TEST_ENDPOINT=http://127.0.0.1:9000 npm run test:integration
const endpoint = process.env.S3_TEST_ENDPOINT;
const env = { STORAGE_PROVIDER: 's3', S3_BUCKET: 'kanoza-test', S3_ENDPOINT: endpoint, S3_ACCESS_KEY_ID: 'minioadmin', S3_SECRET_ACCESS_KEY: 'minioadmin' };

describe.skipIf(!endpoint)('S3 adapter (SeaweedFS)', () => {
  beforeAll(async () => {
    const s3 = new S3Client({ region: 'us-east-1', endpoint, forcePathStyle: true, credentials: { accessKeyId: 'minioadmin', secretAccessKey: 'minioadmin' } });
    try { await s3.send(new CreateBucketCommand({ Bucket: 'kanoza-test' })); } catch { /* already exists */ }
    for (let i = 1; i <= 24; i++) await s3.send(new PutObjectCommand({ Bucket: 'kanoza-test', Key: `projects/onboarding/${String(i).padStart(2, '0')}.mp4`, Body: `v${i}`, ContentType: 'video/mp4' }));
    await s3.send(new PutObjectCommand({ Bucket: 'kanoza-test', Key: 'projects/onboarding/notes.txt', Body: 'x' }));
  });

  const registry = () => new AdapterRegistry().register('s3', createS3Adapter);

  it('lists 24 videos as 10 + 10 + 4', async () => {
    const app = await createServer(loadConfig(env), env, registry());
    const sizes: number[] = [];
    let cursor = '';
    for (;;) {
      const body = (await app.inject({ method: 'GET', url: `/api/videos?folder=projects/onboarding&pageSize=10${cursor ? `&cursor=${cursor}` : ''}` })).json();
      sizes.push(body.items.length);
      if (!body.nextCursor) break;
      cursor = body.nextCursor;
    }
    expect(sizes).toEqual([10, 10, 4]);
  });

  it('folder index: numbered pages over real objects, kept current by a storage event', async () => {
    await expectNumberedPaging(env, registry(), 'projects/onboarding', 24);
  });

  it('signed links play with Range; the bare URL is refused', async () => {
    const signed = { ...env, ACCESS_MODE: 'signed' };
    const app = await createServer(loadConfig(signed), signed, registry());
    const item = (await app.inject({ method: 'GET', url: '/api/videos?folder=projects/onboarding&pageSize=1' })).json().items[0];
    expect((await fetch(item.src, { headers: { Range: 'bytes=0-1' } })).status).toBe(206);
    expect((await fetch(item.src.split('?')[0])).status).toBe(403);
  });
});
