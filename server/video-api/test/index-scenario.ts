import type { AdapterRegistry } from '../src/adapter-registry.js';
import { createServer } from '../src/compose.js';
import { loadConfig } from '../src/config.js';

/**
 * Shared by the adapter integration tests: build the folder index from real (emulated) storage,
 * then check that totals are right and any page can be reached by number.
 */
export async function expectNumberedPaging(
  env: Record<string, string | undefined>,
  registry: AdapterRegistry,
  folder: string,
  expectedTotal: number,
): Promise<void> {
  const withIndex = { ...env, INDEX_PATH: ':memory:', INDEX_EVENTS_TOKEN: 'integration' };
  const app = await createServer(loadConfig(withIndex), withIndex, registry);
  try {
    const rebuilt = await app.inject({ method: 'POST', url: `/api/index/rebuild?folder=${folder}`, headers: { authorization: 'Bearer integration' } });
    expect(rebuilt.statusCode).toBe(200);
    expect(rebuilt.json().files).toBe(expectedTotal);

    const get = async (page: number) => (await app.inject({ method: 'GET', url: `/api/videos?folder=${folder}&pageSize=10&page=${page}` })).json();
    const pageCount = Math.ceil(expectedTotal / 10);
    const last = await get(pageCount); // jump straight to the end
    expect(last.totalCount).toBe(expectedTotal);
    expect(last.items).toHaveLength(expectedTotal - (pageCount - 1) * 10);
    expect(last.nextCursor).toBeNull();

    const ids: string[] = [];
    for (let p = 1; p <= pageCount; p++) ids.push(...(await get(p)).items.map((i: { id: string }) => i.id));
    expect(ids).toHaveLength(expectedTotal);
    expect(new Set(ids).size).toBe(expectedTotal);
    expect(ids).toEqual([...ids].sort()); // key order, so numbered pages never repeat or skip a file

    // A new file arrives: the storage event puts it in the list without a rescan.
    const key = `${folder.replace(/\/?$/, '/')}zz-new.mp4`;
    const event = await app.inject({ method: 'POST', url: '/api/index/events', headers: { authorization: 'Bearer integration' }, payload: { events: [{ type: 'created', key }] } });
    expect(event.json()).toEqual({ applied: 1, ignored: 0 });
    const after = await get(Math.ceil((expectedTotal + 1) / 10));
    expect(after.totalCount).toBe(expectedTotal + 1);
    expect(after.items.at(-1).id).toBe(key);
  } finally {
    await app.close();
  }
}
