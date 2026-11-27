import { buildApp, resolveFolder } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { FolderLister } from '../src/folder-lister.js';
import { PublicUrlResolver, SignedUrlResolver } from '../src/url-resolvers.js';
import { VideoService } from '../src/video-service.js';
import { FakeStorage } from './fake-storage.js';

const keys = [
  ...Array.from({ length: 24 }, (_, i) => `projects/onboarding/${String(i + 1).padStart(2, '0')}.mp4`),
  'projects/onboarding/07.jpg', 'projects/onboarding/03/master.m3u8', 'projects/onboarding/25.avi',
];

async function app(mode: 'public' | 'signed' = 'public', root = '') {
  const storage = new FakeStorage(keys);
  const config = loadConfig({ ACCESS_MODE: mode, ROOT_PREFIX: root, STORAGE_PROVIDER: 'fake' });
  const urls = mode === 'signed' ? new SignedUrlResolver(storage, 600) : new PublicUrlResolver(storage);
  return buildApp(new VideoService(new FolderLister(storage), storage, urls), config);
}
const get = async (a: Awaited<ReturnType<typeof app>>, url: string) => a.inject({ method: 'GET', url });

describe('config', () => {
  it('has sensible defaults', () => {
    const c = loadConfig({ STORAGE_PROVIDER: 'S3' });
    expect(c).toMatchObject({ port: 3000, accessMode: 'public', signedTtlSeconds: 3600, storageProvider: 's3', maxPageSize: 50, corsOrigins: true });
  });
  it('rejects bad values', () => {
    expect(() => loadConfig({ ACCESS_MODE: 'open' })).toThrow(/ACCESS_MODE/);
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT/);
  });
});

describe('resolveFolder', () => {
  it('normalises and confines to the root', () => {
    expect(resolveFolder('projects/demo', '')).toBe('projects/demo/');
    expect(resolveFolder('/projects/demo/', '')).toBe('projects/demo/');
    expect(resolveFolder('demo', 'projects/')).toBe('projects/demo/');
    expect(resolveFolder('projects/demo', 'projects/')).toBe('projects/demo/');
    expect(resolveFolder(undefined, 'projects/')).toBe('projects/');
  });
  it('rejects traversal', () => {
    expect(resolveFolder('../secret', '')).toBeNull();
    expect(resolveFolder('a/../../b', '')).toBeNull();
    expect(resolveFolder('a\\b', '')).toBeNull();
  });
});

describe('GET /api/videos', () => {
  it('returns 10 items with the documented shape', async () => {
    const res = await get(await app(), '/api/videos?folder=projects/onboarding/&pageSize=10');
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.items).toHaveLength(10);
    expect(body.nextCursor).toEqual(expect.any(String));
    expect(body.items[0]).toMatchObject({ id: 'projects/onboarding/01.mp4', title: '01', type: 'progressive', format: 'MP4', playable: true, expiresAt: null });
  });

  it('pages through all 25 videos (24 mp4 + 1 avi) via cursors', async () => {
    const a = await app();
    const ids: string[] = [];
    let cursor = '';
    const sizes: number[] = [];
    for (;;) {
      const body = (await get(a, `/api/videos?folder=projects/onboarding&pageSize=10${cursor ? `&cursor=${cursor}` : ''}`)).json();
      sizes.push(body.items.length);
      ids.push(...body.items.map((i: { id: string }) => i.id));
      if (!body.nextCursor) break;
      cursor = body.nextCursor;
    }
    expect(sizes).toEqual([10, 10, 5]);
    expect(new Set(ids).size).toBe(25);
  });

  it('prefers an HLS master next to the file and attaches the poster', async () => {
    const body = (await get(await app(), '/api/videos?folder=projects/onboarding&pageSize=10')).json();
    const three = body.items.find((i: { id: string }) => i.id.endsWith('/03.mp4'));
    expect(three).toMatchObject({ type: 'hls', format: 'HLS', src: 'https://cdn.test/projects/onboarding/03/master.m3u8' });
    const seven = body.items.find((i: { id: string }) => i.id.endsWith('/07.mp4'));
    expect(seven.poster).toBe('https://cdn.test/projects/onboarding/07.jpg');
  });

  it('marks AVI as not playable', async () => {
    const body = (await get(await app(), '/api/videos?folder=projects/onboarding&pageSize=50')).json();
    expect(body.items.find((i: { id: string }) => i.id.endsWith('25.avi'))).toMatchObject({ playable: false, format: 'AVI' });
  });

  it('signed mode returns expiring links', async () => {
    const body = (await get(await app('signed'), '/api/videos?folder=projects/onboarding&pageSize=2')).json();
    expect(body.items[0].src).toContain('sig=abc');
    expect(body.items[0].expiresAt).toBe(1_000_000 + 600_000);
  });

  it('searches', async () => {
    const body = (await get(await app(), '/api/videos?folder=projects/onboarding&q=25')).json();
    expect(body.items.map((i: { id: string }) => i.id)).toEqual(['projects/onboarding/25.avi']);
  });

  it.each([
    ['folder=../x', 400], ['folder=a&page=0', 400], ['folder=a&pageSize=0', 400], ['folder=a&pageSize=999', 400], ['folder=a&cursor=junk', 400],
  ])('rejects %s', async (qs, status) => expect((await get(await app(), `/api/videos?${qs}`)).statusCode).toBe(status));

  it('empty folder → 200 with no items', async () => {
    const body = (await get(await app(), '/api/videos?folder=empty')).json();
    expect(body).toMatchObject({ items: [], nextCursor: null });
  });

  it('applies CORS headers', async () => {
    const res = await (await app()).inject({ method: 'GET', url: '/api/videos?folder=projects/onboarding', headers: { origin: 'https://site.test' } });
    expect(res.headers['access-control-allow-origin']).toBeDefined();
  });
});

describe('GET /api/videos/item', () => {
  it('returns a fresh signed link for one key', async () => {
    const body = (await get(await app('signed'), '/api/videos/item?id=projects/onboarding/02.mp4')).json();
    expect(body).toMatchObject({ id: 'projects/onboarding/02.mp4', expiresAt: 1_600_000 });
  });
  it('rejects ids outside the root', async () => {
    expect((await get(await app('public', 'projects/'), '/api/videos/item?id=secret/a.mp4')).statusCode).toBe(400);
  });
});
