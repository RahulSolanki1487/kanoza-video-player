# 0003 — Light DOM, stock Bootstrap 5.3, `--kinora-*` theme tokens

Status: Accepted · 2026-11-27

## Context

The player must follow the Bootstrap design standard and look right in any host app. Users also need to rebrand it (colours, font, corner radius) and opt out of playlist thumbnails. Bootstrap's global CSS can't reach inside a shadow DOM.

## Decision

- The element renders its UI in **light DOM** (`createRenderRoot() { return this; }`), using stock Bootstrap 5.3 classes. Bootstrap is a peer dependency the host loads once.
- **Theme tokens:** ten public CSS variables (`--kinora-accent`, `--kinora-accent-contrast`, `--kinora-bg`, `--kinora-surface`, `--kinora-text`, `--kinora-muted`, `--kinora-border`, `--kinora-radius`, `--kinora-font`, `--kinora-video-bg`). Each is read with a fallback to the matching Bootstrap variable and never set by the player, so users can define them on the element or any ancestor.
- **Readable accent text:** unless `--kinora-accent-contrast` is set, the player uses white text on the accent colour when white meets WCAG AA (4.5:1), so Bootstrap blue stays white as designed; otherwise it picks white or black, whichever has the higher contrast.
- **`theme="light | dark | auto"`** sets `data-bs-theme` on the player; unset inherits the site; `auto` follows the site if it sets a theme, else the device.
- **`hide-thumbnails`** removes playlist thumbnails and moves the duration to the right of each row.
- The approved screens in `docs/design/` are the visual spec.

## Alternatives considered

- **Shadow DOM with Bootstrap adopted into each instance:** isolated, but duplicates Bootstrap per player and breaks the host's theme.
- **A custom design system:** would not match Bootstrap host apps out of the box.

## Consequences

- Host CSS that targets generic selectors (e.g. `button {}`) can affect the player; all player classes are prefixed `kinora-`.
- Changing CSS variables at runtime needs `refreshTheme()` to recompute the automatic accent text colour.
