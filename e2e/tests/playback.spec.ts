import { expect, test } from '@playwright/test';
import { CLIP, currentTime, isPaused, open, videoProp } from './helpers';

test.describe('playback', () => {
  test.beforeEach(async ({ page }) => { await open(page, { src: CLIP, muted: true }); });

  test('plays from the big play button, then pauses', async ({ page }) => {
    await page.locator('#p .kanoza-bigplay').click();
    await expect.poll(() => currentTime(page)).toBeGreaterThan(0.3);
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect.poll(() => isPaused(page)).toBe(true);
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  });

  test('seeks with the seek bar', async ({ page }) => {
    await page.locator('#p .kanoza-bigplay').click();
    await expect.poll(() => currentTime(page)).toBeGreaterThan(0.2);
    await page.locator('#p .kanoza-seek').fill('2.5');
    await expect.poll(() => currentTime(page)).toBeGreaterThan(2.3);
  });

  test('keyboard: space toggles play, arrows seek, M mutes, up/down change volume', async ({ page }) => {
    await page.locator('#p .kanoza-root').focus();
    await page.keyboard.press('Space');
    await expect.poll(() => currentTime(page)).toBeGreaterThan(0.2);
    await page.keyboard.press('Space');
    await expect.poll(() => isPaused(page)).toBe(true);

    // The sample clip is about 5 s long, so +5 s lands at its end and -5 s returns near the start.
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => currentTime(page)).toBeGreaterThan(4.5);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => currentTime(page)).toBeLessThan(1);

    await page.keyboard.press('m');
    expect(await videoProp(page, 'muted')).toBe(false);
    await page.keyboard.press('m');
    expect(await videoProp(page, 'muted')).toBe(true);

    await page.keyboard.press('ArrowDown');
    await expect.poll(() => videoProp(page, 'volume')).toBeCloseTo(0.9, 1);
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => videoProp(page, 'volume')).toBeCloseTo(1, 1);
  });

  test('speed menu changes the playback rate', async ({ page }) => {
    await page.locator('#p .kanoza-bigplay').click();
    await page.getByRole('button', { name: 'Playback speed' }).click();
    await page.getByRole('menuitemradio', { name: '1.5×' }).click();
    await expect.poll(() => videoProp(page, 'playbackRate')).toBe(1.5);
  });
});
