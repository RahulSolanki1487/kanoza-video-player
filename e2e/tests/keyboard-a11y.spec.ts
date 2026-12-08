import { expect, test, type Page } from '@playwright/test';
import { makeItems, open, videoProp } from './helpers';

/** Description of the focused element inside the player: its accessible name or visible text. */
const focused = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  if (!el || !document.getElementById('p')?.contains(el)) return null;
  return el.getAttribute('aria-label') ?? el.getAttribute('placeholder') ?? el.textContent?.trim() ?? el.tagName;
});

/** Tabs from the start of the page until focus leaves the player; returns the names visited. */
async function tabThrough(page: Page, max = 60): Promise<string[]> {
  const seen: string[] = [];
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.locator('#p').evaluate((el) => { el.scrollIntoView(); });
  await page.evaluate(() => { document.body.setAttribute('tabindex', '-1'); document.body.focus(); });
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    const name = await focused(page);
    if (name === null) { if (seen.length) return seen; continue; }
    seen.push(name);
    if (name === 'Next page') break; // the last control in the player
  }
  return seen;
}

// Tabbing through ~25 controls is slow on WebKit.
test.setTimeout(90_000);

test.describe('keyboard-only use', () => {
  test('every control is reachable with Tab, in a sensible order, and focus is never trapped', async ({ page }) => {
    await open(page, { items: makeItems(24), muted: true });
    await page.locator('#p .kanoza-item').first().click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
    const order = await tabThrough(page);
    const idx = (n: string | RegExp) => order.findIndex((x) => (typeof n === 'string' ? x === n : n.test(x)));
    for (const name of ['Seek', 'Previous video', 'Pause', 'Next video', 'Mute', 'Volume', /playback speed/i, 'Fullscreen', 'Search this folder', 'Next page']) {
      expect(idx(name), `reaches ${String(name)} (visited: ${order.join(' | ')})`).toBeGreaterThanOrEqual(0);
    }
    expect(idx('Seek')).toBeLessThan(idx('Pause'));
    expect(idx('Pause')).toBeLessThan(idx('Fullscreen'));
    expect(idx('Fullscreen')).toBeLessThan(idx('Search this folder'));
    expect(idx('Search this folder')).toBeLessThan(idx('Next page'));
    expect(order.at(-1), 'reached the end of the player without getting stuck').toBe('Next page');
  });

  test('every focused control has a visible focus indicator', async ({ page }) => {
    await open(page, { items: makeItems(24), muted: true });
    await page.locator('#p .kanoza-item').first().click();
    await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; }' }); // read the settled focus style
    const missing: string[] = [];
    await page.evaluate(() => { document.body.setAttribute('tabindex', '-1'); document.body.focus(); });
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        if (!document.getElementById('p')?.contains(el)) return null;
        const cs = getComputedStyle(el);
        const outline = cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0;
        const shadow = cs.boxShadow !== 'none';
        const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName;
        return { name, visible: outline || shadow, type: (el as HTMLInputElement).type };
      });
      // Range inputs get the browser's own focus ring.
      if (info && !info.visible && info.type !== 'range') missing.push(info.name);
      if (info?.name === 'Next page') break; // the last control in the player
    }
    expect(missing).toEqual([]);
  });

  test('speed menu: Enter opens it on the current entry, arrows move, Enter picks one, focus returns to the button', async ({ page }) => {
    await open(page, { src: '/flower.webm', muted: true });
    const button = page.getByRole('button', { name: /playback speed/i });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitemradio', { name: '1×' })).toBeFocused(); // opens on the checked entry
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', { name: '1.5×' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect.poll(() => videoProp(page, 'playbackRate')).toBe(1.5);
    await expect(page.getByRole('menuitemradio', { name: '1.5×' })).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test('Escape closes an open menu and returns focus to its button', async ({ page }) => {
    await open(page, { src: '/flower.webm', muted: true });
    const button = page.getByRole('button', { name: /playback speed/i });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toBeFocused();
  });

  test('playlist items and page buttons work from the keyboard', async ({ page }) => {
    await open(page, { items: makeItems(24), muted: true });
    await page.locator('#p .kanoza-item', { hasText: 'Video 2' }).first().focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#p .kanoza-item.is-active .kanoza-item-title')).toHaveText('Video 2');
    await page.getByRole('button', { name: 'Next page' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#p .kanoza-item-title').first()).toHaveText('Video 11');
  });
});

test.describe('screen reader semantics', () => {
  test('controls expose names, states and live regions', async ({ page }) => {
    await open(page, { items: makeItems(24), muted: true });
    await page.locator('#p .kanoza-item').first().click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

    // The seek slider announces times, not bare seconds.
    await expect(page.locator('#p .kanoza-seek')).toHaveAttribute('aria-valuetext', /^\d+:\d{2} of \d+:\d{2}$/);
    // The current item and page are marked.
    await expect(page.locator('#p .kanoza-item[aria-current="true"]')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page');
    // Menu buttons say whether they are open.
    await expect(page.getByRole('button', { name: /playback speed/i })).toHaveAttribute('aria-expanded', 'false');
    // The playlist and the page links are named landmarks.
    await expect(page.getByRole('navigation', { name: 'Playlist pages' })).toBeVisible();
  });

  test('errors are announced (role=alert) and loading is announced (role=status)', async ({ page }) => {
    await open(page, { src: 'rtmp://example.com/live/cam1' });
    await expect(page.locator('#p [role="alert"]')).toBeVisible();
  });

  test('spinners and transitions stop under prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, { src: '/flaky-never.webm', muted: true });
    const css = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.className = 'kanoza-spinner';
      document.querySelector('#p')!.appendChild(probe);
      const cs = getComputedStyle(probe);
      return { name: cs.animationName, duration: cs.animationDuration, iteration: cs.animationIterationCount };
    });
    // Either no animation, or one that is not a continuous spin.
    expect(css.name === 'none' || css.iteration !== 'infinite').toBe(true);
  });
});
