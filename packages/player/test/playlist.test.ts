import { nextPosition, previousPosition } from '../src/playlist/navigation.js';
import { pageWindow, rangeLabel, totalPages } from '../src/playlist/pagination.js';
import { StaticProvider } from '../src/playlist/static-provider.js';
import type { PlaylistItem } from '../src/types.js';

const items: PlaylistItem[] = Array.from({ length: 24 }, (_, i) => ({ id: `v${i + 1}`, title: i % 2 ? `Billing ${i + 1}` : `Intro ${i + 1}`, src: `v${i + 1}.mp4` }));

describe('StaticProvider', () => {
  const p = new StaticProvider(items);
  it('returns 10 per page with a total', async () => {
    const r = await p.list({ page: 1, pageSize: 10 });
    expect(r.items).toHaveLength(10);
    expect(r.totalCount).toBe(24);
  });
  it('last page holds the remainder', async () => expect((await p.list({ page: 3, pageSize: 10 })).items).toHaveLength(4));
  it('clamps out-of-range pages', async () => expect((await p.list({ page: 99, pageSize: 10 })).page).toBe(3));
  it('searches titles case-insensitively', async () => {
    const r = await p.list({ page: 1, pageSize: 10, search: 'BILLING' });
    expect(r.totalCount).toBe(12);
    expect(r.items.every((i) => i.title!.startsWith('Billing'))).toBe(true);
  });
  it('handles an empty result', async () => expect((await p.list({ page: 1, pageSize: 10, search: 'zzz' })).items).toEqual([]));
});

describe('pagination helpers', () => {
  it('totalPages', () => { expect(totalPages(24, 10)).toBe(3); expect(totalPages(0, 10)).toBe(1); });
  it('rangeLabel', () => { expect(rangeLabel(1, 10, 24)).toBe('1–10 of 24'); expect(rangeLabel(3, 10, 24)).toBe('21–24 of 24'); expect(rangeLabel(1, 10, 0)).toBe('0 videos'); });
  it('pageWindow collapses gaps', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(10, 20)).toEqual([1, null, 9, 10, 11, null, 20]);
    expect(pageWindow(1, 1)).toEqual([1]);
  });
});

describe('navigation', () => {
  it('next moves within a page, then across pages, then stops', () => {
    expect(nextPosition({ page: 1, index: 3 }, 10, 3)).toEqual({ page: 1, index: 4 });
    expect(nextPosition({ page: 1, index: 9 }, 10, 3)).toEqual({ page: 2, index: 0 });
    expect(nextPosition({ page: 3, index: 3 }, 4, 3)).toBeNull();
  });
  it('previous mirrors it', () => {
    expect(previousPosition({ page: 2, index: 0 })).toEqual({ page: 1, index: -1 });
    expect(previousPosition({ page: 1, index: 0 })).toBeNull();
  });
});
