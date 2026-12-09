import { ExpiryScheduler, type Timers } from '../src/core/refresh-scheduler.js';
import { HttpProvider } from '../src/playlist/http-provider.js';
import type { PlaylistItem } from '../src/types.js';

const apiItem = (i: number) => ({ id: `f/v${i}.mp4`, title: `v${i}`, src: `https://cdn/v${i}.mp4`, type: 'progressive', format: 'MP4', playable: true, expiresAt: null });

function fakeFetch(pages: { items: number[]; next: string | null }[]) {
  const calls: URL[] = [];
  const fn = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input), 'http://x');
    calls.push(url);
    const cursor = url.searchParams.get('cursor');
    const idx = cursor ? Number(cursor) : 0;
    const p = pages[idx]!;
    return new Response(JSON.stringify({ items: p.items.map(apiItem), page: Number(url.searchParams.get('page')), pageSize: 10, nextCursor: p.next }), { status: 200 });
  }) as typeof fetch;
  return { fn, calls };
}

describe('HttpProvider', () => {
  it('requests the documented query and maps hasMore', async () => {
    const { fn, calls } = fakeFetch([{ items: [1, 2], next: '1' }, { items: [3], next: null }]);
    const p = new HttpProvider({ folder: 'f/', fetch: fn });
    const r = await p.list({ page: 1, pageSize: 10, search: 'x' });
    expect(calls[0]!.pathname).toBe('/api/videos');
    expect(calls[0]!.searchParams.get('folder')).toBe('f/');
    expect(calls[0]!.searchParams.get('q')).toBe('x');
    expect(r).toMatchObject({ page: 1, hasMore: true });
    expect(r.items).toHaveLength(2);
  });

  it('follows cursors forward and back', async () => {
    const { fn, calls } = fakeFetch([{ items: [1], next: '1' }, { items: [2], next: '2' }, { items: [3], next: null }]);
    const p = new HttpProvider({ folder: 'f/', fetch: fn });
    await p.list({ page: 1, pageSize: 10 });
    expect((await p.list({ page: 2, pageSize: 10 })).items[0]!.id).toBe('f/v2.mp4');
    expect((await p.list({ page: 3, pageSize: 10 })).hasMore).toBe(false);
    expect((await p.list({ page: 1, pageSize: 10 })).items[0]!.id).toBe('f/v1.mp4');
    expect(calls[1]!.searchParams.get('cursor')).toBe('1');
  });

  it('cannot skip ahead of the pages it has seen', async () => {
    const { fn } = fakeFetch([{ items: [1], next: '1' }, { items: [2], next: null }]);
    const p = new HttpProvider({ folder: 'f/', fetch: fn });
    expect((await p.list({ page: 5, pageSize: 10 })).page).toBe(1);
  });

  it('a new search starts over', async () => {
    const { fn, calls } = fakeFetch([{ items: [1], next: '1' }, { items: [2], next: null }]);
    const p = new HttpProvider({ folder: 'f/', fetch: fn });
    await p.list({ page: 1, pageSize: 10 });
    await p.list({ page: 2, pageSize: 10 });
    const r = await p.list({ page: 2, pageSize: 10, search: 'zzz' });
    expect(r.page).toBe(1);
    expect(calls.at(-1)!.searchParams.get('cursor')).toBeNull();
  });

  it('throws on a failed response', async () => {
    const p = new HttpProvider({ folder: 'f/', fetch: (async () => new Response('no', { status: 500 })) as typeof fetch });
    await expect(p.list({ page: 1, pageSize: 10 })).rejects.toThrow(/500/);
  });

  it('refresh asks for one item and keeps the format', async () => {
    let seen = '';
    const p = new HttpProvider({ folder: 'f/', fetch: (async (u: RequestInfo | URL) => { seen = String(u); return new Response(JSON.stringify({ ...apiItem(1), src: 'https://cdn/new?sig=2' })); }) as typeof fetch });
    const fresh = await p.refresh({ id: 'f/v1.mp4', src: 'old' } as PlaylistItem);
    expect(seen).toBe('/api/videos/item?id=f%2Fv1.mp4');
    expect(fresh.src).toBe('https://cdn/new?sig=2');
  });

  it('sends credentials and custom headers when asked', async () => {
    let init: RequestInit | undefined;
    const p = new HttpProvider({ folder: 'f/', withCredentials: true, headers: () => ({ Authorization: 'Bearer t' }),
      fetch: (async (_u: RequestInfo | URL, i?: RequestInit) => { init = i; return new Response(JSON.stringify({ items: [], page: 1, pageSize: 10, nextCursor: null })); }) as typeof fetch });
    await p.list({ page: 1, pageSize: 10 });
    expect(init?.credentials).toBe('include');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer t');
  });
});

describe('ExpiryScheduler', () => {
  function fakeTimers() {
    let now = 1000;
    const pending: { fn: () => void; at: number; id: number }[] = [];
    let n = 0;
    const timers: Timers = {
      now: () => now,
      set: (fn, ms) => { const id = ++n; pending.push({ fn, at: now + ms, id }); return id; },
      clear: (h) => { const i = pending.findIndex((p) => p.id === h); if (i >= 0) pending.splice(i, 1); },
    };
    return { timers, pending, advance: (ms: number) => { now += ms; for (const p of [...pending].filter((x) => x.at <= now)) { pending.splice(pending.indexOf(p), 1); p.fn(); } } };
  }

  it('fires 60 s before expiry', () => {
    const t = fakeTimers(); const fire = vi.fn();
    new ExpiryScheduler(t.timers).schedule(1000 + 120_000, fire);
    t.advance(59_000); expect(fire).not.toHaveBeenCalled();
    t.advance(1_000); expect(fire).toHaveBeenCalledOnce();
  });
  it('fires immediately when already inside the lead time', () => {
    const t = fakeTimers(); const fire = vi.fn();
    new ExpiryScheduler(t.timers).schedule(1000 + 30_000, fire);
    t.advance(0); expect(fire).toHaveBeenCalledOnce();
  });
  it('rescheduling replaces the pending timer; null and cancel clear it', () => {
    const t = fakeTimers(); const a = vi.fn(); const b = vi.fn();
    const s = new ExpiryScheduler(t.timers);
    s.schedule(1000 + 120_000, a); s.schedule(1000 + 120_000, b);
    expect(t.pending).toHaveLength(1);
    s.schedule(null, a); expect(t.pending).toHaveLength(0);
    s.schedule(1000 + 120_000, a); s.cancel(); expect(t.pending).toHaveLength(0);
  });
});

describe('HttpProvider with a counted listing (backend has a folder index)', () => {
  function countedFetch(total: number) {
    const calls: URL[] = [];
    const fn = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input), 'http://x');
      calls.push(url);
      const size = Number(url.searchParams.get('pageSize'));
      const page = Number(url.searchParams.get('page'));
      const start = (page - 1) * size;
      const ids = Array.from({ length: Math.max(0, Math.min(size, total - start)) }, (_, i) => start + i + 1);
      return new Response(JSON.stringify({ items: ids.map(apiItem), page, pageSize: size, nextCursor: start + size < total ? `ix${start + size}` : null, totalCount: total }), { status: 200 });
    }) as typeof fetch;
    return { fn, calls };
  }

  it('jumps straight to any page by number once it knows the total', async () => {
    const { fn, calls } = countedFetch(95);
    const p = new HttpProvider({ folder: 'f/', fetch: fn });
    const first = await p.list({ page: 1, pageSize: 10 });
    expect(first.totalCount).toBe(95);
    const jump = await p.list({ page: 7, pageSize: 10 });
    expect(jump.page).toBe(7);
    expect(jump.items[0]!.id).toBe('f/v61.mp4');
    expect(calls.at(-1)!.searchParams.get('page')).toBe('7');
    expect(calls.at(-1)!.searchParams.get('cursor')).toBeNull();
  });

  it('keeps a requested page inside the known page count', async () => {
    const { fn } = countedFetch(95);
    const p = new HttpProvider({ folder: 'f/', fetch: fn });
    await p.list({ page: 1, pageSize: 10 });
    expect((await p.list({ page: 50, pageSize: 10 })).page).toBe(10);
  });

  it('forgets the total when the search or page size changes', async () => {
    const { fn } = countedFetch(95);
    const p = new HttpProvider({ folder: 'f/', fetch: fn });
    await p.list({ page: 1, pageSize: 10 });
    expect((await p.list({ page: 3, pageSize: 25 })).page).toBe(1); // new page size: starts over
  });
});
