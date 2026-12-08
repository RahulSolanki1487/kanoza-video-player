import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { CLIP, makeItems, open } from './helpers';

const VTT = 'data:text/vtt;charset=utf-8,' + encodeURIComponent('WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nHello\n');
const withTracks = makeItems(12).map((it, i) => (i === 0 ? { ...it, tracks: [{ src: VTT, label: 'English', lang: 'en', default: true }, { src: VTT, label: 'Español', lang: 'es' }] } : it));

/** The three theme examples from docs/design (default, dark, teal brand). */
const BRAND_TEAL = { '--kanoza-accent': '#0f766e', '--kanoza-surface': '#f0fdfa', '--kanoza-text': '#134e4a', '--kanoza-border': '#cce7e3', '--kanoza-radius': '12px' };

async function scan(page: Page) {
  // video-caption (WCAG 1.2.2) is about the author's media; the player supports captions via `tracks`.
  const result = await new AxeBuilder({ page }).include('#p').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).disableRules(['video-caption']).analyze();
  return result.violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.slice(0, 3).map((n) => `   ${n.target.join(' ')}  ${n.failureSummary?.split('\n').slice(1).join(' ')}`).join('\n')}`);
}

// axe is slow on WebKit, and some tests scan three states.
test.setTimeout(90_000);

test.describe('axe: no WCAG 2.2 AA violations', () => {
  test('light theme with playlist', async ({ page }) => {
    await open(page, { items: makeItems(24), theme: 'light' });
    expect(await scan(page)).toEqual([]);
  });

  test('light theme, playing', async ({ page }) => {
    await open(page, { items: makeItems(24), theme: 'light', muted: true });
    await page.locator('#p .kanoza-item').first().click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });

  test('dark theme', async ({ page }) => {
    await open(page, { items: makeItems(24), theme: 'dark' });
    expect(await scan(page)).toEqual([]);
  });

  test('teal brand theme without thumbnails', async ({ page }) => {
    await open(page, { items: makeItems(24), hideThumbnails: true });
    await page.evaluate((vars) => { for (const [k, v] of Object.entries(vars)) (document.getElementById('p') as HTMLElement).style.setProperty(k, v); }, BRAND_TEAL);
    expect(await scan(page)).toEqual([]);
  });

  test('speed and captions menus open', async ({ page }) => {
    await open(page, { items: withTracks, muted: true });
    await page.locator('#p .kanoza-item').first().click();
    await page.getByRole('button', { name: 'Playback speed' }).click();
    await expect(page.getByRole('menuitemradio', { name: '1.5×' })).toBeVisible();
    expect(await scan(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /captions|subtitles/i }).click();
    await expect(page.getByRole('menuitemradio', { name: 'English' })).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });

  test('error and empty states', async ({ page }) => {
    await open(page, { src: 'rtmp://example.com/live/cam1' });
    await expect(page.locator('#p [role="alert"]')).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await open(page, { items: [{ id: 'avi', title: 'Field demo', src: 'https://example.com/f.avi', playable: false }, ...makeItems(2)] });
    await page.locator('#p .kanoza-item').first().click();
    await expect(page.locator('#p [role="alert"]')).toBeVisible();
    expect(await scan(page)).toEqual([]);

    await open(page, { items: [] });
    await expect(page.getByText('No videos in this folder')).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });

  test('phone viewport with the combined settings menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, { items: withTracks, muted: true });
    await page.locator('#p .kanoza-item').first().click();
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('menuitemradio', { name: '1.5×' })).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });
});
