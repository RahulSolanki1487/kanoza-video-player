import { expect, test } from '@playwright/test';
import { CLIP, open } from './helpers';

test('theme="dark" sets the colour mode and --kanoza-accent restyles the player', async ({ page }) => {
  await open(page, { src: CLIP, theme: 'dark' });
  await expect(page.locator('#p')).toHaveAttribute('data-bs-theme', 'dark');
  await page.evaluate(() => (document.getElementById('p') as HTMLElement).style.setProperty('--kanoza-accent', 'rgb(124, 58, 237)'));
  const colour = await page.locator('#p .kanoza-btn.is-accent').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(colour).toBe('rgb(124, 58, 237)');
});

test.describe('folder playlist from a backend', () => {
  const all = Array.from({ length: 24 }, (_, i) => ({ id: `f${i + 1}`, title: `Folder video ${i + 1}`, src: CLIP, durationSec: 29 }));

  test('pages with cursors from /api/videos', async ({ page }) => {
    const requests: string[] = [];
    await page.route('**/api/videos**', (route) => {
      const url = new URL(route.request().url());
      requests.push(url.search);
      const size = Number(url.searchParams.get('pageSize') ?? 10);
      const start = Number(url.searchParams.get('cursor') ?? 0);
      const items = all.slice(start, start + size);
      const next = start + size < all.length ? String(start + size) : undefined;
      return route.fulfill({ json: { items, nextCursor: next, page: Math.floor(start / size) + 1, pageSize: size } });
    });
    await open(page, { folder: 'projects/onboarding/', providerUrl: '/api/videos', muted: true });
    const titles = page.locator('#p .kanoza-item-title');
    await expect(titles).toHaveCount(10);
    await expect(titles.first()).toHaveText('Folder video 1');
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(titles.first()).toHaveText('Folder video 11');
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(titles).toHaveCount(4);
    expect(requests.some((r) => r.includes('folder=projects%2Fonboarding%2F'))).toBe(true);
  });
});
