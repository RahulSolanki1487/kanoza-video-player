# Kanoza Player — approved screen designs

Approved on 27 Nov 2026. These screens are the visual spec for v1: the player should match them.
Live, editable canvas: [Kanoza Player — Screen Designs](https://claude.ai/artifact/STH8RzDWz1PAoiWwfBG5ih).

| Screen | Image | What it shows |
| --- | --- | --- |
| Desktop | [main.png](images/main.png) | Player + Bootstrap control bar, folder playlist of 10 with pagination, "Needs conversion" badge |
| Mobile | [mobile.png](images/mobile.png) | Playlist stacked under the player, 44 px touch targets, quality/speed behind one settings button |
| Live | [live.png](images/live.png) | LIVE badge, rewind window, "behind live" readout with **Go live**, live / reconnecting / ended streams |
| Website | [website.png](images/website.png) | The player embedded in an ordinary site page; playlist stacks under the player on phones |
| States | [states.png](images/states.png) | Buffering, unsupported format, network error, RTMP link (v2), signed link refreshing, empty folder |
| Theming | [theming.png](images/theming.png) | Default Bootstrap, custom brand with thumbnails off, dark mode; CSS variables and attributes |

![Desktop](images/main.png)

## Design rules the code must follow

- **Stock Bootstrap 5.3** classes and tokens. The player renders in light DOM, so the host site's Bootstrap theme applies.
- **Theme tokens** (`--kanoza-*`) fall back to Bootstrap variables. See the table in [theming.png](images/theming.png).
- **`theme="light | dark | auto"`** and **`hide-thumbnails`** (React: `hideThumbnails`) are part of the public API.
- **Text on the accent colour** switches between white and black, whichever is more readable.
- **Touch targets** are at least 44 px on mobile. Every icon-only button has an `aria-label`.

## Folders

- `images/` — 2× PNG renders of each screen.
- `html/` — the same screens as static HTML pages you can open in a browser (system fonts; no network).
- `source/` — the original design-canvas files (`.dc.html` + `canvas.json`). Edit the canvas linked above, then re-export.
