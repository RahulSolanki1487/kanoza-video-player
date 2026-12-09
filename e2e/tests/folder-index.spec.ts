import { expect, test } from '@playwright/test';
import { CLIP, open } from './helpers';

const TOTAL = 95;
const all = Array.from({ length: TOTAL }, (_, i) => ({ id: `f${i + 1}`, title: `Folder video ${String(i + 1).padStart(3, '0')}`, src: CLIP, durationSec: 5 }));

test.describe('folder with an index (backend returns totalCount)', () => {
  test('shows numbered pages and jumps straight to any page', async ({ page }) => {
    const requests: URL[] = [];
    await page.route('**/api/videos**', (route) => {
      const url = new URL(route.request().url());
      requests.push(url);
      const size = Number(url.searchParams.get('pageSize') ?? 10);
      const n = Number(url.searchParams.get('page') ?? 1);
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      const matches = q ? all.filter((v) => v.title.toLowerCase().includes(q)) : all;
      const items = matches.slice((n - 1) * size, n * size);
      return route.fulfill({ json: { items, page: n, pageSize: size, nextCursor: n * size < matches.length ? `ix${n * size}` : null, totalCount: matches.length } });
    });
    await open(page, { folder: 'projects/onboarding/', providerUrl: '/api/videos', muted: true });
    const titles = page.locator('#p .kanoza-item-title');
    await expect(titles).toHaveCount(10);
    await expect(page.locator('#p .kanoza-count').first()).toHaveText('95 videos');
    await expect(page.locator('#p .kanoza-playlist-foot .kanoza-count')).toContainText('1–10 of 95');

    // Numbered pages are offered, and the last one is reachable without visiting the ones before it.
    await page.getByRole('button', { name: 'Page 10' }).click();
    await expect(titles.first()).toHaveText('Folder video 091');
    await expect(titles).toHaveCount(5);
    const jump = requests.at(-1)!;
    expect(jump.searchParams.get('page')).toBe('10');
    expect(jump.searchParams.get('cursor')).toBeNull();
    expect(requests).toHaveLength(2); // page 1, then page 10: nothing in between

    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(titles.first()).toHaveText('Folder video 081');
  });

  test('search recounts the total and starts at page 1', async ({ page }) => {
    await page.route('**/api/videos**', (route) => {
      const url = new URL(route.request().url());
      const size = Number(url.searchParams.get('pageSize') ?? 10);
      const n = Number(url.searchParams.get('page') ?? 1);
      const q = (url.searchParams.get('q') ?? '').toLowerCase();
      const matches = q ? all.filter((v) => v.title.toLowerCase().includes(q)) : all;
      return route.fulfill({ json: { items: matches.slice((n - 1) * size, n * size), page: n, pageSize: size, nextCursor: null, totalCount: matches.length } });
    });
    await open(page, { folder: 'projects/onboarding/', providerUrl: '/api/videos', muted: true });
    await expect(page.locator('#p .kanoza-count').first()).toHaveText('95 videos');
    await page.getByRole('button', { name: 'Page 2' }).click();
    await expect(page.locator('#p .kanoza-item-title').first()).toHaveText('Folder video 011');
    await page.getByLabel('Search this folder').fill('video 05');
    await expect(page.locator('#p .kanoza-count').first()).toHaveText('10 videos');
    await expect(page.locator('#p .kanoza-item-title').first()).toHaveText('Folder video 050');
    await expect(page.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
  });
});
