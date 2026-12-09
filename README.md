# Kanoza video player

An adaptive video player as a web component, with a folder playlist that reads straight from your cloud storage. One core works in plain HTML, React, Vue and Angular. It uses your site's Bootstrap 5 theme and is easy to rebrand.

> **Status: 1.0.0 is on npm** ([player](https://www.npmjs.com/package/@kanoza/player), [react](https://www.npmjs.com/package/@kanoza/react-video-player), [vue](https://www.npmjs.com/package/@kanoza/vue-video-player), [angular](https://www.npmjs.com/package/@kanoza/angular-video-player)), published with provenance. Not yet done: the docs site and a pass on real devices. See the [delivery plan](docs/plan.md).

![Kanoza desktop design (mockup)](docs/design/images/main.png)

[What it does](#what-it-does) · [Install](#install) · [Quick start](#quick-start) · [Folder playlists](#folder-playlists-from-cloud-storage) · [Theming](#theming) · [Requirements](#requirements) · [Contributing](#contributing) · [Docs](#docs)

## What it does

**Playback**
- Plays **MP4/WebM** from any URL, adaptive **HLS** (hls.js) and **DASH** (Shaka Player), each engine loaded only when a stream of that type plays.
- **Live** HLS and DASH from any source: LIVE badge, "behind live" readout, Go live button, automatic reconnect, "stream ended" state. RTMP is planned for v2.
- Automatic quality switching from measured bandwidth, with a manual quality menu, capped to the player size and to data-saver mode.
- Speed menu, WebVTT captions (from files or from HLS manifests), picture-in-picture, fullscreen, keyboard shortcuts, and a combined settings menu on phones.

**Playlist**
- Lists a folder's videos **10 per page** with search, next/previous and optional thumbnails.
- Reads folders from **AWS S3 (and S3-compatible stores), Azure Blob Storage and Google Cloud Storage** through a small reference backend, with public or **signed URLs** that renew before they expire without interrupting playback.
- An optional **folder index** gives exact counts and numbered pages that jump to any page, for folders with thousands of videos.

**Fits into your site**
- Uses your **Bootstrap 5.3** theme, with ten `--kanoza-*` CSS variables to rebrand it and `theme="light | dark | auto"`.
- Renders in the light DOM, so your own CSS applies. Safe to import during server-side rendering (checked with Next.js, Nuxt and Angular SSR).
- Small: the core is about 21 KB gzipped including Lit; hls.js and Shaka load on demand.
- Accessible: operable by keyboard alone, labelled for screen readers, and checked against WCAG 2.2 AA with axe in three browser engines.
- A `kanoza-stats` event reports bandwidth, bitrate, buffer and dropped frames for your analytics.

## Install

```sh
npm install @kanoza/player            # the <kanoza-player> web component
npm install @kanoza/react-video-player             # or @kanoza/vue-video-player, or @kanoza/angular-video-player (each includes the player)

# only for the formats you play (loaded on demand, never for plain MP4/WebM):
npm install hls.js@~1.7.4 shaka-player@~5.3.0
```

The four packages are versioned together: use the same version of all of them.

## Quick start

Load Bootstrap 5.3 once on your page, then register the element:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css">
<script type="module">
  import '@kanoza/player/define';
  const player = document.querySelector('kanoza-player');
  player.items = [
    { id: '1', title: 'Intro', src: 'https://example.com/intro.mp4' },
    { id: '2', title: 'Live', src: 'https://example.com/stream.m3u8' },
  ];
</script>
<kanoza-player heading="My videos" theme="auto"></kanoza-player>
```

A single video: `<kanoza-player src="https://example.com/video.m3u8"></kanoza-player>`.

```tsx
// React (also fine in the Next.js App Router: the wrapper is marked 'use client')
import { Player } from '@kanoza/react-video-player';

<Player items={items} theme="auto" hideThumbnails autoplayNext />;
```

```vue
<script setup>
import { ref } from 'vue';
import { KanozaPlayer } from '@kanoza/vue-video-player';
const page = ref(1);
</script>
<template><KanozaPlayer :items="items" v-model:page="page" theme="auto" @select="onSelect" /></template>
```

```ts
// Angular (standalone component; the element runs outside Angular's zone)
import { KanozaPlayerComponent } from '@kanoza/angular-video-player';
// template: <kanoza-video [items]="items" [(page)]="page" theme="auto" (kanozaSelect)="onSelect($event)" />
```

Item options worth knowing:
- **Live:** set `live: true`, and for a list of live streams `status: 'live' | 'reconnecting' | 'ended'`.
- **Captions:** `tracks: [{ src, label, lang }]`.
- **Formats browsers cannot play** (AVI, WMV, FLV, MKV): `playable: false` shows a "Needs conversion" badge and a clear message instead of a broken player.

### Bundlers and server-side rendering

hls.js and Shaka are optional peer dependencies. Bundlers such as webpack (Next.js) and Vite try to resolve them even though they load only when a stream plays, so install the ones you use, or the build fails with "Can't resolve 'hls.js'" or "'shaka-player'".

The element registers only in the browser and renders an empty `<kanoza-player>` tag on the server, so importing it in server-rendered code is safe.

## Folder playlists from cloud storage

Run the reference backend (`server/video-api`), then point the player at a folder:

```html
<kanoza-player folder="projects/onboarding/" provider-url="https://your-api.example.com/api/videos"></kanoza-player>
```

The backend lists the folder through an adapter for S3, Azure Blob or Google Cloud Storage, prefers an HLS rendition next to a file when one exists, attaches posters, and returns public or signed URLs. Setup per cloud, the bucket CORS checklist, signed links, and the folder index for large folders: [storage and backend setup](docs/setup/storage.md). A local stack with no cloud account (storage emulators in Docker) is included.

The quality menu appears only for adaptive sources (HLS with several levels); plain MP4 files play without it.

## Theming

Set any of the ten variables on the element or an ancestor. Unset ones fall back to Bootstrap's.

```css
kanoza-player {
  --kanoza-accent: #7c3aed;   /* play button, progress, active item */
  --kanoza-radius: .75rem;
}
```

`--kanoza-accent`, `--kanoza-accent-contrast`, `--kanoza-bg`, `--kanoza-surface`, `--kanoza-text`, `--kanoza-muted`, `--kanoza-border`, `--kanoza-radius`, `--kanoza-font`, `--kanoza-video-bg`. Text on the accent is white when that passes WCAG AA, otherwise the more readable of white or black. `theme="light | dark | auto"` sets Bootstrap's colour mode on the player.

## Analytics

`kanoza-stats` fires every 5 s while playing (set `stats-interval` in ms, `0` to turn it off) with `bandwidthBps`, `bitrate`, `bufferAheadSec`, `droppedFrames`, `totalFrames`, `height` and more. `player.getStats()` returns the same on demand. Values the browser or engine cannot give are `null`.

## Keyboard

Space or K play/pause · Left/Right seek 5 s · Up/Down volume · M mute · F fullscreen · N/P next/previous. Menus open on the current entry; arrow keys move, Escape closes.

## Requirements

- **Browsers:** current Chrome, Edge, Firefox and Safari. On iPhone: iOS 17.1 and newer play HLS through hls.js; iOS 16 plays HLS natively, without a quality menu, and not DASH. The suite runs in Chromium, Firefox and WebKit; a pass on real iPhone and Android devices is still to do.
- **Styling:** Bootstrap 5.3 on the page for the default look, or your own values for the `--kanoza-*` variables.
- **Backend and development:** Node 22.13 or newer (the optional folder index uses Node's built-in SQLite).

## Develop

```sh
npm install
npm run typecheck && npm test && npm run build
npm run dev                # React demo
npm run size               # bundle-size budget for the core (run after the build)
npm run test:integration   # storage adapters; needs `docker compose up -d` (see docs/setup/storage.md)
npm run test:e2e           # Playwright on Chromium, Firefox, WebKit; first run: npm run install:browsers -w @kanoza/e2e
npm run changeset          # describe a user-visible change for the changelog
```

### Repository layout

```
docs/            plan, architecture, ADRs, setup guides, approved designs
packages/player  @kanoza/player: the <kanoza-player> web component
packages/react   @kanoza/react-video-player: React wrapper
packages/vue     @kanoza/vue-video-player: Vue 3 wrapper
packages/angular @kanoza/angular-video-player: Angular standalone component
server/video-api @kanoza/video-api: reference backend (folder listing, signed URLs, optional index)
apps/            demo apps (React, Vue, Angular)
e2e/             Playwright end-to-end and accessibility tests
```

## Contributing

Issues and pull requests are welcome. Work on a branch (`feature/<name>` or `fix/<name>`), run `npm run typecheck && npm test && npm run build`, and add a changeset (`npm run changeset`) when users will notice the change. The pull request template lists the checks. How releases are made: [releasing](docs/setup/releasing.md).

## Roadmap

`1.0.0` is out; still to do is the docs site, a reference FFmpeg transcode job, and a pass on real devices. After 1.0: RTMP live through a media server (MediaMTX), a WebRTC engine for sub-second latency, and optional DRM. Details and status: [delivery plan](docs/plan.md).

## Docs

| | |
| --- | --- |
| [Storage and backend setup](docs/setup/storage.md) | Run the backend, per-cloud notes, bucket CORS, signed links, folder index |
| [Releasing](docs/setup/releasing.md) | Changesets, npm publish with provenance |
| [Delivery plan](docs/plan.md) | Phases, checklists, gates, risks |
| [Architecture](docs/architecture.md) | Research, library choices, API, theming tokens, storage contract |
| [Decision records](docs/adr/README.md) | Why each key decision was made |
| [Screen designs](docs/design/README.md) | Approved mockups: desktop, mobile, live, website, states, theming |

## License

[Apache-2.0](LICENSE)
