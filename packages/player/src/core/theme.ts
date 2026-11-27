import type { ThemeMode } from '../types.js';

/**
 * Resolves the `data-bs-theme` value for the player.
 * - `light` / `dark`: forced.
 * - `auto`: the site's own theme if it sets one, else the device preference.
 * - unset: `null`, meaning inherit from the site.
 */
export function resolveTheme(
  mode: ThemeMode | null | undefined,
  siteTheme: string | null,
  prefersDark: boolean,
): 'light' | 'dark' | null {
  if (mode === 'light' || mode === 'dark') return mode;
  if (mode === 'auto') {
    if (siteTheme === 'light' || siteTheme === 'dark') return siteTheme;
    return prefersDark ? 'dark' : 'light';
  }
  return null;
}
