/** Layout rules Bootstrap doesn't provide. Colours come only from `--kanoza-*` tokens with Bootstrap fallbacks. */
export const KANOZA_CSS = `
kanoza-player {
  --_accent: var(--kanoza-accent, var(--bs-primary, #0d6efd));
  --_on-accent: var(--kanoza-accent-contrast, var(--_kanoza-on-accent, #fff));
  --_bg: var(--kanoza-bg, var(--bs-body-bg, #fff));
  --_surface: var(--kanoza-surface, var(--bs-tertiary-bg, #f8f9fa));
  --_text: var(--kanoza-text, var(--bs-body-color, #212529));
  --_muted: var(--kanoza-muted, var(--bs-secondary-color, #6c757d));
  --_border: var(--kanoza-border, var(--bs-border-color, #dee2e6));
  --_radius: var(--kanoza-radius, var(--bs-border-radius, .375rem));
  display: block; color: var(--_text); font-family: var(--kanoza-font, inherit);
}
kanoza-player .kanoza-root { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; outline: none; }
@media (min-width: 992px) { kanoza-player .kanoza-root.has-playlist { grid-template-columns: minmax(0, 1fr) 22rem; align-items: start; } }
kanoza-player .kanoza-card { background: var(--_bg); border: 1px solid var(--_border); border-radius: var(--_radius); overflow: hidden; }
kanoza-player .kanoza-stage { position: relative; background: var(--kanoza-video-bg, #000); aspect-ratio: 16 / 9; }
kanoza-player .kanoza-video { width: 100%; height: 100%; display: block; background: var(--kanoza-video-bg, #000); }
kanoza-player .kanoza-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .5rem; padding: 1rem; color: #fff; text-align: center; }
kanoza-player .kanoza-overlay .alert { max-width: 32rem; text-align: left; margin: 0; }
kanoza-player .kanoza-bigplay { width: 4.5rem; height: 4.5rem; border-radius: 50%; border: 0; background: var(--_accent); color: var(--_on-accent); display: flex; align-items: center; justify-content: center; }
kanoza-player .kanoza-bigplay svg { width: 2rem; height: 2rem; }
kanoza-player .kanoza-spinner { width: 3rem; height: 3rem; border: .3rem solid rgba(255,255,255,.35); border-top-color: #fff; border-radius: 50%; animation: kanoza-spin .8s linear infinite; }
@keyframes kanoza-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { kanoza-player .kanoza-spinner { animation: none; } kanoza-player * { scroll-behavior: auto; transition-duration: .01ms !important; } }
kanoza-player .kanoza-controls { background: var(--_surface); padding: .5rem .75rem .75rem; }
/* 24px tall hit area (WCAG 2.5.8) around the 6px track: the padding is outside the painted background. */
kanoza-player .kanoza-seek { width: 100%; box-sizing: content-box; padding: .5625rem 0; margin: -.25rem 0 0; background-clip: content-box !important; accent-color: var(--_accent); background-color: transparent; }
kanoza-player .kanoza-row { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
kanoza-player .kanoza-spacer { flex: 1 1 auto; }
kanoza-player .kanoza-btn { min-width: 2.25rem; height: 2.25rem; display: inline-flex; align-items: center; justify-content: center; padding: 0 .5rem; background: var(--_bg); color: var(--_text); border: 1px solid var(--_border); border-radius: var(--_radius); font: inherit; }
kanoza-player .kanoza-btn:hover { background: var(--_surface); }
kanoza-player .kanoza-root:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }
kanoza-player .kanoza-menu button:focus-visible { outline: 2px solid var(--_accent); outline-offset: -2px; }
kanoza-player .kanoza-btn:focus-visible, kanoza-player .kanoza-item:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }
kanoza-player .kanoza-btn.is-accent { background: var(--_accent); border-color: var(--_accent); color: var(--_on-accent); }
kanoza-player .kanoza-volume { width: 5rem; accent-color: var(--_accent); }
kanoza-player .kanoza-time { font-variant-numeric: tabular-nums; font-family: var(--bs-font-monospace, monospace); font-size: .875rem; color: var(--_text); white-space: nowrap; }
kanoza-player .kanoza-status { color: var(--_muted); font-size: .875rem; }
kanoza-player .kanoza-menu-wrap { position: relative; }
kanoza-player .kanoza-menu { position: absolute; right: 0; bottom: calc(100% + .25rem); z-index: 5; min-width: 9rem; padding: .25rem 0; margin: 0; list-style: none; background: var(--_bg); border: 1px solid var(--_border); border-radius: var(--_radius); box-shadow: 0 .5rem 1rem rgba(0,0,0,.15); }
kanoza-player .kanoza-menu button { display: block; width: 100%; text-align: left; padding: .35rem .85rem; background: none; border: 0; color: var(--_text); font: inherit; }
kanoza-player .kanoza-menu button:hover { background: var(--_surface); }
kanoza-player .kanoza-menu button[aria-checked="true"] { font-weight: 600; color: var(--_accent); }
kanoza-player .kanoza-live { display: inline-flex; align-items: center; gap: .35rem; font-weight: 600; font-size: .8rem; padding: .15rem .5rem; border-radius: 999px; background: #dc3545; color: #fff; }
kanoza-player .kanoza-btn.is-live { color: #dc3545; border-color: #dc3545; font-weight: 600; }
kanoza-player .kanoza-btn.is-live::before { content: ''; width: .5rem; height: .5rem; border-radius: 50%; background: currentColor; margin-right: .4rem; }
kanoza-player .kanoza-mobile-only { display: none; }
kanoza-player .kanoza-settings { min-width: 12rem; max-height: min(60vh, 11rem); overflow: auto; }
kanoza-player .kanoza-settings h6 { margin: .35rem .85rem .1rem; font-size: .7rem; text-transform: uppercase; letter-spacing: .04em; color: var(--_muted); }
kanoza-player .kanoza-live.is-behind { background: var(--_muted); }
kanoza-player .kanoza-meta { padding: .75rem 1rem; }
kanoza-player .kanoza-meta h2 { font-size: 1.25rem; margin: 0 0 .15rem; }
kanoza-player .kanoza-meta p { margin: 0; color: var(--_muted); font-size: .875rem; overflow-wrap: anywhere; }
kanoza-player .kanoza-playlist-head { padding: .75rem 1rem; background: var(--_surface); border-bottom: 1px solid var(--_border); }
kanoza-player .kanoza-playlist-head h3 { font-size: 1.1rem; margin: 0; }
kanoza-player .kanoza-count { color: var(--_muted); font-size: .875rem; }
kanoza-player .kanoza-list { list-style: none; margin: 0; padding: 0; }
kanoza-player .kanoza-item { display: flex; align-items: center; gap: .75rem; width: 100%; padding: .5rem 1rem; background: var(--_bg); color: var(--_text); border: 0; border-bottom: 1px solid var(--_border); text-align: left; font: inherit; min-height: 2.75rem; }
kanoza-player .kanoza-item:hover { background: var(--_surface); }
kanoza-player .kanoza-item.is-active { background: var(--_accent); color: var(--_on-accent); }
kanoza-player .kanoza-item.is-active .kanoza-item-sub { color: inherit; }
kanoza-player .kanoza-thumb { position: relative; flex: 0 0 4.5rem; aspect-ratio: 16 / 9; background: #343a40; border-radius: .25rem; overflow: hidden; }
kanoza-player .kanoza-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
kanoza-player .kanoza-dur { font-variant-numeric: tabular-nums; font-size: .75rem; }
kanoza-player .kanoza-thumb .kanoza-dur { position: absolute; right: .2rem; bottom: .2rem; padding: 0 .3rem; border-radius: .2rem; background: rgba(0,0,0,.8); color: #fff; }
kanoza-player .kanoza-item-body { flex: 1 1 auto; min-width: 0; }
kanoza-player .kanoza-item-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
kanoza-player .kanoza-item-sub { color: var(--_muted); font-size: .8rem; }
kanoza-player .kanoza-playlist-foot { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .75rem 1rem; background: var(--_surface); flex-wrap: wrap; }
kanoza-player .kanoza-empty { text-align: center; padding: 2.5rem 1rem; color: var(--_muted); }
kanoza-player .kanoza-empty svg { width: 2.5rem; height: 2.5rem; }
kanoza-player .kanoza-playlist .page-link { min-width: 1.75rem; min-height: 1.75rem; }
kanoza-player .kanoza-page.is-active { background: var(--_accent); border-color: var(--_accent); color: var(--_on-accent); }
@media (max-width: 575.98px) { kanoza-player .kanoza-controls .kanoza-row { flex-wrap: nowrap; gap: .35rem; } kanoza-player .kanoza-prev { display: none; } kanoza-player .kanoza-time { font-size: .8rem; } kanoza-player .kanoza-menu { max-width: calc(100vw - 3rem); } kanoza-player .kanoza-desktop-only { display: none; } kanoza-player .kanoza-mobile-only { display: block; } kanoza-player .kanoza-btn { min-width: 2.75rem; height: 2.75rem; } kanoza-player .kanoza-item { min-height: 2.75rem; } kanoza-player .kanoza-volume { display: none; } }
`;

let injected = false;

/** Adds the stylesheet to the document once. */
export function ensureStyles(doc: Document = document): void {
  if (injected || doc.getElementById('kanoza-styles')) { injected = true; return; }
  const style = doc.createElement('style');
  style.id = 'kanoza-styles';
  style.textContent = KANOZA_CSS;
  doc.head.prepend(style);
  injected = true;
}
