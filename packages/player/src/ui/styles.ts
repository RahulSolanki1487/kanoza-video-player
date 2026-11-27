/** Layout rules Bootstrap doesn't provide. Colours come only from `--kinora-*` tokens with Bootstrap fallbacks. */
export const KINORA_CSS = `
kinora-player {
  --_accent: var(--kinora-accent, var(--bs-primary, #0d6efd));
  --_on-accent: var(--kinora-accent-contrast, var(--_kinora-on-accent, #fff));
  --_bg: var(--kinora-bg, var(--bs-body-bg, #fff));
  --_surface: var(--kinora-surface, var(--bs-tertiary-bg, #f8f9fa));
  --_text: var(--kinora-text, var(--bs-body-color, #212529));
  --_muted: var(--kinora-muted, var(--bs-secondary-color, #6c757d));
  --_border: var(--kinora-border, var(--bs-border-color, #dee2e6));
  --_radius: var(--kinora-radius, var(--bs-border-radius, .375rem));
  display: block; color: var(--_text); font-family: var(--kinora-font, inherit);
}
kinora-player .kinora-root { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; outline: none; }
@media (min-width: 992px) { kinora-player .kinora-root.has-playlist { grid-template-columns: minmax(0, 1fr) 22rem; align-items: start; } }
kinora-player .kinora-card { background: var(--_bg); border: 1px solid var(--_border); border-radius: var(--_radius); overflow: hidden; }
kinora-player .kinora-stage { position: relative; background: var(--kinora-video-bg, #000); aspect-ratio: 16 / 9; }
kinora-player .kinora-video { width: 100%; height: 100%; display: block; background: var(--kinora-video-bg, #000); }
kinora-player .kinora-overlay { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: .5rem; padding: 1rem; color: #fff; text-align: center; }
kinora-player .kinora-overlay .alert { max-width: 32rem; text-align: left; margin: 0; }
kinora-player .kinora-bigplay { width: 4.5rem; height: 4.5rem; border-radius: 50%; border: 0; background: var(--_accent); color: var(--_on-accent); display: flex; align-items: center; justify-content: center; }
kinora-player .kinora-bigplay svg { width: 2rem; height: 2rem; }
kinora-player .kinora-spinner { width: 3rem; height: 3rem; border: .3rem solid rgba(255,255,255,.35); border-top-color: #fff; border-radius: 50%; animation: kinora-spin .8s linear infinite; }
@keyframes kinora-spin { to { transform: rotate(360deg); } }
kinora-player .kinora-controls { background: var(--_surface); padding: .5rem .75rem .75rem; }
kinora-player .kinora-seek { width: 100%; margin: 0 0 .5rem; accent-color: var(--_accent); background: transparent; }
kinora-player .kinora-row { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
kinora-player .kinora-spacer { flex: 1 1 auto; }
kinora-player .kinora-btn { min-width: 2.25rem; height: 2.25rem; display: inline-flex; align-items: center; justify-content: center; padding: 0 .5rem; background: var(--_bg); color: var(--_text); border: 1px solid var(--_border); border-radius: var(--_radius); font: inherit; }
kinora-player .kinora-btn:hover { background: var(--_surface); }
kinora-player .kinora-btn:focus-visible, kinora-player .kinora-item:focus-visible { outline: 2px solid var(--_accent); outline-offset: 2px; }
kinora-player .kinora-btn.is-accent { background: var(--_accent); border-color: var(--_accent); color: var(--_on-accent); }
kinora-player .kinora-volume { width: 5rem; accent-color: var(--_accent); }
kinora-player .kinora-time { font-variant-numeric: tabular-nums; font-family: var(--bs-font-monospace, monospace); font-size: .875rem; color: var(--_text); white-space: nowrap; }
kinora-player .kinora-status { color: var(--_muted); font-size: .875rem; }
kinora-player .kinora-menu-wrap { position: relative; }
kinora-player .kinora-menu { position: absolute; right: 0; bottom: calc(100% + .25rem); z-index: 5; min-width: 9rem; padding: .25rem 0; margin: 0; list-style: none; background: var(--_bg); border: 1px solid var(--_border); border-radius: var(--_radius); box-shadow: 0 .5rem 1rem rgba(0,0,0,.15); }
kinora-player .kinora-menu button { display: block; width: 100%; text-align: left; padding: .35rem .85rem; background: none; border: 0; color: var(--_text); font: inherit; }
kinora-player .kinora-menu button:hover { background: var(--_surface); }
kinora-player .kinora-menu button[aria-checked="true"] { font-weight: 600; color: var(--_accent); }
kinora-player .kinora-live { display: inline-flex; align-items: center; gap: .35rem; font-weight: 600; font-size: .8rem; padding: .15rem .5rem; border-radius: 999px; background: #dc3545; color: #fff; }
kinora-player .kinora-btn.is-live { color: #dc3545; border-color: #dc3545; font-weight: 600; }
kinora-player .kinora-btn.is-live::before { content: ''; width: .5rem; height: .5rem; border-radius: 50%; background: currentColor; margin-right: .4rem; }
kinora-player .kinora-mobile-only { display: none; }
kinora-player .kinora-settings { min-width: 12rem; max-height: min(60vh, 11rem); overflow: auto; }
kinora-player .kinora-settings h6 { margin: .35rem .85rem .1rem; font-size: .7rem; text-transform: uppercase; letter-spacing: .04em; color: var(--_muted); }
kinora-player .kinora-live.is-behind { background: var(--_muted); }
kinora-player .kinora-meta { padding: .75rem 1rem; }
kinora-player .kinora-meta h2 { font-size: 1.25rem; margin: 0 0 .15rem; }
kinora-player .kinora-meta p { margin: 0; color: var(--_muted); font-size: .875rem; overflow-wrap: anywhere; }
kinora-player .kinora-playlist-head { padding: .75rem 1rem; background: var(--_surface); border-bottom: 1px solid var(--_border); }
kinora-player .kinora-playlist-head h3 { font-size: 1.1rem; margin: 0; }
kinora-player .kinora-count { color: var(--_muted); font-size: .875rem; }
kinora-player .kinora-list { list-style: none; margin: 0; padding: 0; }
kinora-player .kinora-item { display: flex; align-items: center; gap: .75rem; width: 100%; padding: .5rem 1rem; background: var(--_bg); color: var(--_text); border: 0; border-bottom: 1px solid var(--_border); text-align: left; font: inherit; min-height: 2.75rem; }
kinora-player .kinora-item:hover { background: var(--_surface); }
kinora-player .kinora-item.is-active { background: var(--_accent); color: var(--_on-accent); }
kinora-player .kinora-item.is-active .kinora-item-sub { color: inherit; opacity: .85; }
kinora-player .kinora-thumb { position: relative; flex: 0 0 4.5rem; aspect-ratio: 16 / 9; background: #343a40; border-radius: .25rem; overflow: hidden; }
kinora-player .kinora-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
kinora-player .kinora-dur { font-variant-numeric: tabular-nums; font-size: .75rem; }
kinora-player .kinora-thumb .kinora-dur { position: absolute; right: .2rem; bottom: .2rem; padding: 0 .3rem; border-radius: .2rem; background: rgba(0,0,0,.8); color: #fff; }
kinora-player .kinora-item-body { flex: 1 1 auto; min-width: 0; }
kinora-player .kinora-item-title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
kinora-player .kinora-item-sub { color: var(--_muted); font-size: .8rem; }
kinora-player .kinora-playlist-foot { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .75rem 1rem; background: var(--_surface); flex-wrap: wrap; }
kinora-player .kinora-empty { text-align: center; padding: 2.5rem 1rem; color: var(--_muted); }
kinora-player .kinora-empty svg { width: 2.5rem; height: 2.5rem; }
kinora-player .kinora-page.is-active { background: var(--_accent); border-color: var(--_accent); color: var(--_on-accent); }
@media (max-width: 575.98px) { kinora-player .kinora-controls .kinora-row { flex-wrap: nowrap; gap: .35rem; } kinora-player .kinora-prev { display: none; } kinora-player .kinora-time { font-size: .8rem; } kinora-player .kinora-menu { max-width: calc(100vw - 3rem); } kinora-player .kinora-desktop-only { display: none; } kinora-player .kinora-mobile-only { display: block; } kinora-player .kinora-btn { min-width: 2.75rem; height: 2.75rem; } kinora-player .kinora-item { min-height: 2.75rem; } kinora-player .kinora-volume { display: none; } }
`;

let injected = false;

/** Adds the stylesheet to the document once. */
export function ensureStyles(doc: Document = document): void {
  if (injected || doc.getElementById('kinora-styles')) { injected = true; return; }
  const style = doc.createElement('style');
  style.id = 'kinora-styles';
  style.textContent = KINORA_CSS;
  doc.head.prepend(style);
  injected = true;
}
