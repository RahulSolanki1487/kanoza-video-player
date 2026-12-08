import { expect, test } from '@playwright/test';
import { CLIP, makeItems, open } from './helpers';

test.describe('error and empty states', () => {
  test('RTMP link shows the "not supported yet" message and no retry', async ({ page }) => {
    await open(page, { src: 'rtmp://example.com/live/cam1' });
    const alert = page.locator('#p [role="alert"]');
    await expect(alert).toContainText("RTMP streams aren't supported yet");
    await expect(alert).toContainText('planned for v2');
    await expect(alert.getByRole('button')).toHaveCount(0);
  });

  test('a format the browser cannot play shows "Needs conversion" and offers the next video', async ({ page }) => {
    const items = [{ id: 'avi', title: 'Field demo', src: 'https://example.com/field.avi', playable: false }, ...makeItems(2)];
    await open(page, { items });
    await expect(page.locator('#p .badge', { hasText: 'Needs conversion' })).toBeVisible();
    await page.locator('#p .kanoza-item', { hasText: 'Field demo' }).click();
    await expect(page.locator('#p [role="alert"]')).toContainText("This video can't play in this browser");
    await page.getByRole('button', { name: 'Play next video' }).click();
    await expect(page.locator('#p .kanoza-item.is-active')).toContainText('Video 1');
    await expect(page.locator('#p [role="alert"]')).toHaveCount(0);
  });

  test('a network error shows a message and "Try again" recovers once the file is back', async ({ page }) => {
    const id = `net-${test.info().project.name}`;
    const src = `/flaky-${id}.webm`;
    await page.request.get(`/__flaky/${id}/down`);
    await open(page, { src, muted: true });
    await expect(page.locator('#p [role="alert"]')).toContainText("Couldn't load this video");
    await page.request.get(`/__flaky/${id}/up`);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('#p [role="alert"]')).toHaveCount(0);
  });

  test('an empty list shows the empty folder state', async ({ page }) => {
    await open(page, { items: [] });
    await expect(page.getByText('No videos in this folder')).toBeVisible();
    await expect(page.getByText('Files you add will show here.')).toBeVisible();
  });
});
