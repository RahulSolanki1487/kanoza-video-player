import { AdapterRegistry } from '../src/adapter-registry.js';
import { createServer } from '../src/compose.js';
import { loadConfig } from '../src/config.js';
import { FakeStorage } from './fake-storage.js';

const keys = Array.from({ length: 95 }, (_, i) => `projects/demo/${String(i + 1).padStart(3, '0')}.mp4`);
const TOKEN = 's3cret';

async function server(env: Record<string, string> = {}) {
  const storage = new FakeStorage(keys);
  const full = { STORAGE_PROVIDER: 'fake', INDEX_PATH: ':memory:', INDEX_EVENTS_TOKEN: TOKEN, ...env };
  const app = await createServer(loadConfig(full), full, new AdapterRegistry().register('fake', () => storage));
  return { app, storage };
}
type App = Awaited<ReturnType<typeof server>>['app'];
const list = async (app: App, query: string) => (await app.inject({ method: 'GET', url: `/api/videos?folder=projects/demo&pageSize=10&${query}` })).json();
const post = (app: App, url: string, payload: unknown, headers: Record<string, string> = { authorization: `Bearer ${TOKEN}` }) =>
  app.inject({ method: 'POST', url, payload: payload as object, headers });

describe('numbered paging through the API', () => {
  it('after a rebuild, returns totalCount and any page by number', async () => {
    const { app } = await server();
    expect((await post(app, '/api/index/rebuild?folder=projects/demo', {})).json()).toEqual({ folder: 'projects/demo/', files: 95 });
    const p1 = await list(app, 'page=1');
    expect(p1.totalCount).toBe(95);
    expect(p1.items).toHaveLength(10);
    const p10 = await list(app, 'page=10');
    expect(p10.items.map((i: { title: string }) => i.title)).toEqual(['091', '092', '093', '094', '095']);
    expect(p10.nextCursor).toBeNull();
  });

  it('before any scan it still answers (cursor paging, no total) and builds the index in the background', async () => {
    const { app, storage } = await server();
    const first = await list(app, 'page=1');
    expect(first.items).toHaveLength(10);
    expect(first.totalCount).toBeUndefined();
    await vi.waitFor(async () => { expect((await list(app, 'page=1')).totalCount).toBe(95); });
    expect(storage.listCalls).toBeGreaterThan(0);
  });

  it('storage events change the list: a new file appears, a deleted one disappears', async () => {
    const { app } = await server();
    await post(app, '/api/index/rebuild?folder=projects/demo', {});
    await post(app, '/api/index/events', { events: [{ type: 'created', key: 'projects/demo/096.mp4' }, { type: 'removed', key: 'projects/demo/001.mp4' }] });
    const p1 = await list(app, 'page=1');
    expect(p1.totalCount).toBe(95);
    expect(p1.items[0].title).toBe('002');
    expect((await list(app, 'page=10')).items.at(-1).title).toBe('096');
  });

  it('search is counted too', async () => {
    const { app } = await server();
    await post(app, '/api/index/rebuild?folder=projects/demo', {});
    const hit = await list(app, 'page=1&q=09');
    expect(hit.totalCount).toBe(7); // 009 and 090-095
    expect(hit.items.map((i: { title: string }) => i.title)).toEqual(['009', '090', '091', '092', '093', '094', '095']);
  });

  it('keeps cursor paging working when the index is switched off', async () => {
    const { app } = await server({ INDEX_PATH: '', INDEX_EVENTS_TOKEN: '' });
    const p1 = await list(app, 'page=1');
    expect(p1.totalCount).toBeUndefined();
    expect((await list(app, `page=2&cursor=${p1.nextCursor}`)).items[0].title).toBe('011');
  });
});

describe('index endpoints: access', () => {
  it('reject a missing or wrong secret, accept a bearer header or ?token=', async () => {
    const { app } = await server();
    const body = { events: [{ type: 'created', key: 'projects/demo/200.mp4' }] };
    expect((await post(app, '/api/index/events', body, {})).statusCode).toBe(401);
    expect((await post(app, '/api/index/events', body, { authorization: 'Bearer nope' })).statusCode).toBe(401);
    expect((await post(app, '/api/index/events', body, { authorization: `Bearer ${TOKEN}` })).statusCode).toBe(200);
    expect((await post(app, `/api/index/events?token=${TOKEN}`, body, {})).statusCode).toBe(200);
    expect((await post(app, '/api/index/rebuild?folder=projects/demo', {}, {})).statusCode).toBe(401);
  });

  it('are not there at all without INDEX_EVENTS_TOKEN', async () => {
    const { app } = await server({ INDEX_EVENTS_TOKEN: '' });
    expect((await post(app, '/api/index/events', { events: [] }, {})).statusCode).toBe(404);
  });

  it('refuse a folder outside the root, and a payload nobody recognises', async () => {
    const { app } = await server({ ROOT_PREFIX: 'projects/' });
    expect((await post(app, '/api/index/rebuild?folder=../secret', {})).statusCode).toBe(400);
    expect((await post(app, '/api/index/events', { hello: 'world' })).statusCode).toBe(400);
  });

  it('answer the Azure Event Grid validation handshake', async () => {
    const { app } = await server();
    const res = await post(app, `/api/index/events?token=${TOKEN}`, [{ eventType: 'Microsoft.EventGrid.SubscriptionValidationEvent', subject: '', data: { validationCode: 'hello' } }], {});
    expect(res.json()).toEqual({ validationResponse: 'hello' });
  });
});
