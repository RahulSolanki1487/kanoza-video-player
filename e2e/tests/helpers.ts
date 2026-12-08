import type { Page } from '@playwright/test';

export const CLIP = '/flower.webm';

export interface Item { id: string; title: string; src: string; durationSec?: number; playable?: boolean }

export function makeItems(count: number): Item[] {
  return Array.from({ length: count }, (_, i) => ({ id: `v${i + 1}`, title: `Video ${i + 1}`, src: CLIP, durationSec: 29 }));
}

/** Loads the harness and sets properties on <kanoza-player id="p">. Values must be JSON-serialisable. */
export async function open(page: Page, props: Record<string, unknown>): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => customElements.get('kanoza-player') !== undefined);
  await page.evaluate((p) => { Object.assign(document.getElementById('p') as HTMLElement, p); }, props);
}

export const currentTime = (page: Page): Promise<number> => page.evaluate(() => (document.querySelector('#p video') as HTMLVideoElement).currentTime);
export const isPaused = (page: Page): Promise<boolean> => page.evaluate(() => (document.querySelector('#p video') as HTMLVideoElement).paused);
export const videoProp = (page: Page, key: 'muted' | 'volume' | 'playbackRate'): Promise<number | boolean> =>
  page.evaluate((k) => (document.querySelector('#p video') as HTMLVideoElement)[k], key);

/** The playlist row whose title is exactly `title` ("Video 1" must not match "Video 10"). */
export const item = (page: Page, title: string) =>
  page.locator('#p .kanoza-item').filter({ has: page.locator('.kanoza-item-title', { hasText: new RegExp(`^${title}$`) }) });
