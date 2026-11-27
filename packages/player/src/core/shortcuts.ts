export type ShortcutAction =
  | { type: 'toggle-play' }
  | { type: 'seek'; delta: number }
  | { type: 'volume'; delta: number }
  | { type: 'toggle-mute' }
  | { type: 'fullscreen' }
  | { type: 'next' }
  | { type: 'previous' };

const MAP: Record<string, ShortcutAction> = {
  ' ': { type: 'toggle-play' },
  k: { type: 'toggle-play' },
  ArrowLeft: { type: 'seek', delta: -5 },
  ArrowRight: { type: 'seek', delta: 5 },
  ArrowUp: { type: 'volume', delta: 0.1 },
  ArrowDown: { type: 'volume', delta: -0.1 },
  m: { type: 'toggle-mute' },
  f: { type: 'fullscreen' },
  n: { type: 'next' },
  p: { type: 'previous' },
};

/** Looks up a key press; returns null for unmapped keys or when a modifier is held. */
export function shortcutFor(key: string, mods: { ctrl?: boolean; alt?: boolean; meta?: boolean } = {}): ShortcutAction | null {
  if (mods.ctrl || mods.alt || mods.meta) return null;
  return MAP[key.length === 1 ? key.toLowerCase() : key] ?? null;
}
