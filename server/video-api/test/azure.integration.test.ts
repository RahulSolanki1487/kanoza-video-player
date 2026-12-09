import { spawn, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import { BlobServiceClient } from '@azure/storage-blob';
import { AdapterRegistry } from '../src/adapter-registry.js';
import { createAzureAdapter } from '../src/adapters/azure-blob.js';
import { createServer } from '../src/compose.js';
import { loadConfig } from '../src/config.js';
import { expectNumberedPaging } from './index-scenario.js';

// Azurite's well-known development account.
const CONNECTION = 'DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;BlobEndpoint=http://127.0.0.1:10555/devstoreaccount1;';
const env = { STORAGE_PROVIDER: 'azure', AZURE_STORAGE_CONNECTION_STRING: CONNECTION, AZURE_STORAGE_CONTAINER: 'videos' };

let azurite: ChildProcess;

async function waitForAzurite(): Promise<void> {
  const service = BlobServiceClient.fromConnectionString(CONNECTION);
  for (let i = 0; i < 60; i++) {
    try { await service.getProperties(); return; } catch { await new Promise((r) => setTimeout(r, 500)); }
  }
  throw new Error('Azurite did not start');
}

beforeAll(async () => {
  const bin = createRequire(import.meta.url).resolve('azurite/dist/src/blob/main.js');
  azurite = spawn(process.execPath, [bin, '--inMemoryPersistence', '--blobPort', '10555', '--silent', '--skipApiVersionCheck'], { stdio: 'ignore' });
  await waitForAzurite();
  const container = BlobServiceClient.fromConnectionString(CONNECTION).getContainerClient('videos');
  await container.create();
  const put = (name: string, body: string, contentType = 'video/mp4') =>
    container.getBlockBlobClient(name).upload(body, body.length, { blobHTTPHeaders: { blobContentType: contentType } });
  for (let i = 1; i <= 24; i++) await put(`projects/onboarding/${String(i).padStart(2, '0')}.mp4`, `video-${i}`);
  await put('projects/onboarding/07.jpg', 'jpg', 'image/jpeg');
  await put('projects/onboarding/03/master.m3u8', '#EXTM3U', 'application/vnd.apple.mpegurl');
  await put('projects/onboarding/readme.txt', 'hi', 'text/plain');
  await put('projects/onboarding/25.avi', 'avi', 'video/x-msvideo');
});

afterAll(() => { azurite?.kill(); });

const registry = () => new AdapterRegistry().register('azure', createAzureAdapter);

describe('Azure Blob adapter (Azurite)', () => {
  it('lists a 24+ video folder 10 per page and continues by cursor', async () => {
    const app = await createServer(loadConfig(env), env, registry());
    const ids: string[] = [];
    const sizes: number[] = [];
    let cursor = '';
    for (;;) {
      const res = await app.inject({ method: 'GET', url: `/api/videos?folder=projects/onboarding&pageSize=10${cursor ? `&cursor=${cursor}` : ''}` });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      sizes.push(body.items.length);
      ids.push(...body.items.map((i: { id: string }) => i.id));
      if (!body.nextCursor) break;
      cursor = body.nextCursor;
    }
    expect(sizes).toEqual([10, 10, 5]);
    expect(new Set(ids).size).toBe(25);
    expect(ids.some((id) => id.endsWith('.txt') || id.endsWith('.jpg'))).toBe(false);
  });

  it('prefers HLS master, attaches poster, flags AVI', async () => {
    const app = await createServer(loadConfig(env), env, registry());
    const body = (await app.inject({ method: 'GET', url: '/api/videos?folder=projects/onboarding&pageSize=50' })).json();
    const by = (suffix: string) => body.items.find((i: { id: string }) => i.id.endsWith(suffix));
    expect(by('/03.mp4')).toMatchObject({ type: 'hls', format: 'HLS' });
    expect(by('/03.mp4').src).toContain('/projects/onboarding/03/master.m3u8');
    expect(by('/07.mp4').poster).toContain('07.jpg');
    expect(by('/25.avi')).toMatchObject({ playable: false });
  });

  it('signed mode: the SAS link plays, and the same blob without it does not', async () => {
    const signedEnv = { ...env, ACCESS_MODE: 'signed', SIGNED_URL_TTL_SECONDS: '300' };
    const app = await createServer(loadConfig(signedEnv), signedEnv, registry());
    const body = (await app.inject({ method: 'GET', url: '/api/videos?folder=projects/onboarding&pageSize=1' })).json();
    const item = body.items[0];
    expect(item.expiresAt).toBeGreaterThan(Date.now());
    const ok = await fetch(item.src, { headers: { Range: 'bytes=0-3' } });
    expect(ok.status).toBe(206);
    const bare = await fetch(item.src.split('?')[0]);
    expect(bare.status).toBe(403); // private container: anonymous access is refused
  });

  it('signed mode: an expired link is refused', async () => {
    const signedEnv = { ...env, ACCESS_MODE: 'signed' };
    const adapter = createAzureAdapter(signedEnv);
    const { url } = await adapter.sign('projects/onboarding/01.mp4', -3600);
    expect((await fetch(url)).status).toBe(403);
  });

  it('/api/videos/item issues a fresh link', async () => {
    const signedEnv = { ...env, ACCESS_MODE: 'signed' };
    const app = await createServer(loadConfig(signedEnv), signedEnv, registry());
    const res = await app.inject({ method: 'GET', url: '/api/videos/item?id=projects/onboarding/02.mp4' });
    expect(res.statusCode).toBe(200);
    expect((await fetch(res.json().src)).status).toBe(200);
  });

  it('folder index: numbered pages over real blobs, kept current by a storage event', async () => {
    await expectNumberedPaging(env, registry(), 'projects/onboarding', 25);
  });

  it('empty folder returns no items', async () => {
    const app = await createServer(loadConfig(env), env, registry());
    expect((await app.inject({ method: 'GET', url: '/api/videos?folder=nothing-here' })).json().items).toEqual([]);
  });
});
