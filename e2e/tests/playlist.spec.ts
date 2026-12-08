import { expect, test } from '@playwright/test';
import { currentTime, item, makeItems, open } from './helpers';

const titles = (page: import('@playwright/test').Page) => page.locator('#p .kanoza-item-title');

test.describe('playlist', () => {
  test.beforeEach(async ({ page }) => { await open(page, { items: makeItems(24), muted: true }); });

  test('pages 24 videos as 10 + 10 + 4 with numbered pages', async ({ page }) => {
    await expect(titles(page)).toHaveCount(10);
    await expect(titles(page).first()).toHaveText('Video 1');
    await expect(page.locator('#p .kanoza-count').first()).toHaveText('24 videos');

    await page.getByRole('button', { name: 'Page 2' }).click();
    await expect(titles(page).first()).toHaveText('Video 11');
    await expect(titles(page)).toHaveCount(10);

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(titles(page)).toHaveCount(4);
    await expect(titles(page).last()).toHaveText('Video 24');
    await expect(page.locator('li.page-item.disabled button[aria-label="Next page"]')).toHaveCount(1);

    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(titles(page).first()).toHaveText('Video 11');
  });

  test('clicking an item selects it and starts it', async ({ page }) => {
    const selected = page.evaluate(() => new Promise<string>((resolve) => {
      document.getElementById('p')!.addEventListener('kanoza-select', (e) => resolve((e as CustomEvent).detail.item.title), { once: true });
    }));
    await item(page, 'Video 3').click();
    expect(await selected).toBe('Video 3');
    await expect(page.locator('#p .kanoza-item.is-active')).toContainText('Video 3');
    await expect(page.locator('#p .kanoza-meta h2')).toHaveText('Video 3');
  });

  test('next and previous buttons move through the list', async ({ page }) => {
    await item(page, 'Video 1').click();
    await page.getByRole('button', { name: 'Next video' }).click();
    await expect(page.locator('#p .kanoza-item.is-active .kanoza-item-title')).toHaveText('Video 2');
    await page.getByRole('button', { name: 'Previous video' }).click();
    await expect(page.locator('#p .kanoza-item.is-active .kanoza-item-title')).toHaveText('Video 1');
  });

  test('keyboard N / P move through the list', async ({ page }) => {
    await item(page, 'Video 1').click();
    await page.locator('#p .kanoza-root').focus();
    await page.keyboard.press('n');
    await expect(page.locator('#p .kanoza-item.is-active .kanoza-item-title')).toHaveText('Video 2');
    await page.keyboard.press('p');
    await expect(page.locator('#p .kanoza-item.is-active .kanoza-item-title')).toHaveText('Video 1');
  });

  test('search filters the list and shows the empty state', async ({ page }) => {
    await page.getByLabel('Search this folder').fill('Video 2');
    await expect(titles(page)).toHaveText(['Video 2', 'Video 20', 'Video 21', 'Video 22', 'Video 23', 'Video 24']);
    await page.getByLabel('Search this folder').fill('zzz');
    await expect(page.getByText('No videos in this folder')).toBeVisible();
    await expect(page.getByText('Nothing matches your search.')).toBeVisible();
  });

  test('clicking an item starts playing it', async ({ page }) => {
    await item(page, 'Video 2').click();
    await expect.poll(() => currentTime(page)).toBeGreaterThan(0.3);
  });
});
