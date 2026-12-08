import { html, svg } from 'lit';

const icon = (path: ReturnType<typeof svg>) =>
  html`<svg class="kanoza-icon" width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" focusable="false">${path}</svg>`;

export const iconPlay = icon(svg`<path d="M11.596 8.697l-6.363 3.692A.5.5 0 0 1 4.5 11.96V4.04a.5.5 0 0 1 .733-.43l6.363 3.692a.5.5 0 0 1 0 .395z"/>`);
export const iconPause = icon(svg`<path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"/>`);
export const iconPrev = icon(svg`<path d="M3.5 3.5a.5.5 0 0 1 1 0v9a.5.5 0 0 1-1 0zm9 .5v8a.5.5 0 0 1-.8.4L6.4 8.4a.5.5 0 0 1 0-.8l5.3-4A.5.5 0 0 1 12.5 4z"/>`);
export const iconNext = icon(svg`<path d="M12.5 3.5a.5.5 0 0 0-1 0v9a.5.5 0 0 0 1 0zM3.5 4v8a.5.5 0 0 0 .8.4l5.3-4a.5.5 0 0 0 0-.8l-5.3-4A.5.5 0 0 0 3.5 4z"/>`);
export const iconVolume = icon(svg`<path d="M9 2.5v11a.5.5 0 0 1-.8.4L4.7 11H2.5A.5.5 0 0 1 2 10.5v-5a.5.5 0 0 1 .5-.5h2.2l3.5-2.9a.5.5 0 0 1 .8.4zm2.6 2.3a4.5 4.5 0 0 1 0 6.4l-.7-.7a3.5 3.5 0 0 0 0-5z"/>`);
export const iconMuted = icon(svg`<path d="M9 2.5v11a.5.5 0 0 1-.8.4L4.7 11H2.5A.5.5 0 0 1 2 10.5v-5a.5.5 0 0 1 .5-.5h2.2l3.5-2.9a.5.5 0 0 1 .8.4zm2.1 3.9l.7-.7 1.4 1.4 1.4-1.4.7.7-1.4 1.4 1.4 1.4-.7.7-1.4-1.4-1.4 1.4-.7-.7L12.5 8z"/>`);
export const iconFullscreen = icon(svg`<path d="M1.5 1h4a.5.5 0 0 1 0 1H2v3.5a.5.5 0 0 1-1 0v-4a.5.5 0 0 1 .5-.5zm9 0h4a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0V2h-3.5a.5.5 0 0 1 0-1zM1 10.5a.5.5 0 0 1 1 0V14h3.5a.5.5 0 0 1 0 1h-4a.5.5 0 0 1-.5-.5zm13 0a.5.5 0 0 1 1 0v4a.5.5 0 0 1-.5.5h-4a.5.5 0 0 1 0-1H14z"/>`);
export const iconSettings = icon(svg`<path d="M11.5 2a1.5 1.5 0 0 1 1.45 1.1H15v1h-2.05a1.5 1.5 0 0 1-2.9 0H1v-1h9.05A1.5 1.5 0 0 1 11.5 2zm-7 5a1.5 1.5 0 0 1 1.45 1.1H15v1H5.95a1.5 1.5 0 0 1-2.9 0H1v-1h2.05A1.5 1.5 0 0 1 4.5 7zm7 5a1.5 1.5 0 0 1 1.45 1.1H15v1h-2.05a1.5 1.5 0 0 1-2.9 0H1v-1h9.05a1.5 1.5 0 0 1 1.45-1.1z"/>`);
export const iconPip = icon(svg`<path d="M0 3.5A1.5 1.5 0 0 1 1.5 2h13A1.5 1.5 0 0 1 16 3.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 0 12.5zM1.5 3a.5.5 0 0 0-.5.5v9a.5.5 0 0 0 .5.5h13a.5.5 0 0 0 .5-.5v-9a.5.5 0 0 0-.5-.5zM8 8.5A1.5 1.5 0 0 1 9.5 7h3A1.5 1.5 0 0 1 14 8.5v2a1.5 1.5 0 0 1-1.5 1.5h-3A1.5 1.5 0 0 1 8 10.5z"/>`);
export const iconFolder = icon(svg`<path d="M.54 3.87.5 3a2 2 0 0 1 2-2h3.67a2 2 0 0 1 1.41.59L8.41 2.4H13.5a2 2 0 0 1 2 2V12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2zM2.5 2a1 1 0 0 0-1 1v.5h12V4.4a1 1 0 0 0-1-1H8l-1.1-1.1A1 1 0 0 0 6.2 2z"/>`);
