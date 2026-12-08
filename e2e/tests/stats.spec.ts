import { expect, test, type Page } from '@playwright/test';
import { CLIP, open } from './helpers';

/** Collects `kanoza-stats` details on window.__stats. */
const listen = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __stats: Record<string, unknown>[] };
  w.__stats = [];
  document.getElementById('p')!.addEventListener('kanoza-stats', (e) => w.__stats.push((e as CustomEvent).detail));
});
const stats = (page: Page) => page.evaluate(() => (window as unknown as { __stats: Record<string, unknown>[] }).__stats);

test.describe('kanoza-stats', () => {
  test('sends samples while a file plays, with real numbers where the browser has them', async ({ page }) => {
    await open(page, { src: CLIP, muted: true, statsInterval: 500 });
    await listen(page);
    await page.locator('#p .kanoza-bigplay').click();
    await expect.poll(async () => (await stats(page)).length).toBeGreaterThanOrEqual(2);
    const s = (await stats(page)).at(-1)!;
    expect(s.engine).toBe('native');
    expect(s.currentTime).toBeGreaterThan(0);
    expect(s.bufferAheadSec).toBeGreaterThanOrEqual(0);
    expect(s.height).toBeGreaterThan(0);
    expect(s.playbackRate).toBe(1);
    expect(s.live).toBe(false);
    expect(typeof s.droppedFrames).toBe('number');
    expect(typeof s.totalFrames).toBe('number');
    // A plain file has no bitrate ladder and no bandwidth estimate.
    expect(s.bitrate).toBeNull();
    expect(s.bandwidthBps).toBeNull();
  });

  test('pausing sends a final sample and then it goes quiet', async ({ page }) => {
    await open(page, { src: CLIP, muted: true, statsInterval: 5000 });
    await listen(page);
    await page.locator('#p .kanoza-bigplay').click();
    await expect.poll(() => page.evaluate(() => (document.querySelector('#p video') as HTMLVideoElement).currentTime)).toBeGreaterThan(0.3);
    expect(await stats(page)).toHaveLength(0); // the 5 s interval has not elapsed yet
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect.poll(async () => (await stats(page)).length).toBe(1);
    await page.waitForTimeout(1500);
    expect(await stats(page)).toHaveLength(1);
  });

  test('statsInterval="0" sends nothing', async ({ page }) => {
    await open(page, { src: CLIP, muted: true, statsInterval: 0 });
    await listen(page);
    await page.locator('#p .kanoza-bigplay').click();
    await expect.poll(() => page.evaluate(() => (document.querySelector('#p video') as HTMLVideoElement).currentTime)).toBeGreaterThan(1.2);
    await page.getByRole('button', { name: 'Pause' }).click();
    expect(await stats(page)).toHaveLength(0);
  });

  test('getStats() returns a sample on demand', async ({ page }) => {
    await open(page, { src: CLIP, muted: true });
    const s = await page.evaluate(() => (document.getElementById('p') as unknown as { getStats(): Record<string, unknown> }).getStats());
    expect(s).toMatchObject({ engine: 'native', live: false, bitrate: null });
  });
});
