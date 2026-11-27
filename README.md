# Kinora video player

An adaptive video player web component with a folder playlist, styled with Bootstrap 5 and easy to rebrand. One core works in Angular, React, Vue and plain HTML.

> **Status:** Phase 1 (core player) in progress. Not published to npm yet. See the [delivery plan](docs/plan.md).

![Kinora desktop design](docs/design/images/main.png)

## What it does

- Plays MP4/WebM files from any storage URL (blob storage, S3, GCS) and adaptive **HLS**; **DASH** arrives in Phase 3.
- Switches quality automatically based on network bandwidth, with a manual quality menu.
- Lists a folder's videos **10 per page** with pagination; click a video to play it.
- Plays **live** HLS/DASH streams from any source. RTMP is planned for v2.
- Uses your site's **Bootstrap 5.3** theme, with `--kinora-*` CSS variables to rebrand it and `theme="light | dark | auto"`.
- Playlist thumbnails are optional (`hide-thumbnails`).

## Planned usage

```html
<kinora-player folder="courses/onboarding/" theme="auto"></kinora-player>
```

```tsx
import { KinoraPlayer } from '@kinora/react';

<KinoraPlayer folder="courses/onboarding/" theme="auto" hideThumbnails />;
```

## Docs

| | |
| --- | --- |
| [Delivery plan](docs/plan.md) | Phases, checklists, gates, risks |
| [Architecture](docs/architecture.md) | Research, library choices, API, theming tokens, storage contract |
| [Decision records](docs/adr/README.md) | Why each key decision was made |
| [Screen designs](docs/design/README.md) | Approved mockups: desktop, mobile, live, website, states, theming |

## Repository layout

```
docs/            plan, architecture, ADRs, approved designs
packages/player  @kinora/player — the <kinora-player> web component (Phase 1)
packages/react   @kinora/react — React wrapper (Phase 1)
apps/            demo apps
```

## License

[Apache-2.0](LICENSE)
