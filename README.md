# Kanoza video player

An adaptive video player web component with a folder playlist, styled with Bootstrap 5 and easy to rebrand. One core works in Angular, React, Vue and plain HTML.

> **Status:** Phase 1 (core player) in progress. Not published to npm yet. See the [delivery plan](docs/plan.md).

![Kanoza desktop design](docs/design/images/main.png)

## What it does

- Plays MP4/WebM files from any storage URL (blob storage, S3, GCS) and adaptive **HLS**; **DASH** arrives in Phase 3.
- Switches quality automatically based on network bandwidth, with a manual quality menu.
- Lists a folder's videos **10 per page** with pagination; click a video to play it.
- Plays **live** HLS/DASH streams from any source. RTMP is planned for v2.
- Uses your site's **Bootstrap 5.3** theme, with `--kanoza-*` CSS variables to rebrand it and `theme="light | dark | auto"`.
- Playlist thumbnails are optional (`hide-thumbnails`).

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
import '@kanoza/player/define';
import { Player } from '@kanoza/react';

<Player items={items} theme="auto" hideThumbnails autoplayNext onError={(e) => console.log(e.detail.code)} />;
```

```vue
<script setup>
import { ref } from 'vue';
import { KanozaPlayer } from '@kanoza/vue';
const page = ref(1);
</script>
<template><KanozaPlayer :items="items" v-model:page="page" theme="auto" @select="onSelect" /></template>
```

```ts
// Angular (standalone component; the element runs outside Angular's zone)
import { KanozaPlayerComponent } from '@kanoza/angular';
// template: <kanoza-video [items]="items" [(page)]="page" theme="auto" (kanozaSelect)="onSelect($event)" />
```

In Vue add `isCustomElement: (tag) => tag === 'kanoza-player'` to the template compiler options if you use the element directly. Live streams: set `live: true` and, for a live list, `status: 'live' | 'reconnecting' | 'ended'` on items. DASH (`.mpd`) loads Shaka only when one plays. Captions: add `tracks: [{ src, label, lang }]` to an item.

Folder playlists: run the reference backend and set `folder="projects/onboarding/"` and `provider-url` (see [storage and backend setup](docs/setup/storage.md)). The quality menu appears only for adaptive sources (HLS with several levels); plain MP4 files play without it.

## Theming

Set any of the ten variables on the element or an ancestor. Unset ones fall back to Bootstrap's.

```css
kanoza-player {
  --kanoza-accent: #7c3aed;   /* play button, progress, active item */
  --kanoza-radius: .75rem;
}
```

`--kanoza-accent`, `--kanoza-accent-contrast`, `--kanoza-bg`, `--kanoza-surface`, `--kanoza-text`, `--kanoza-muted`, `--kanoza-border`, `--kanoza-radius`, `--kanoza-font`, `--kanoza-video-bg`. Text on the accent is white when that passes WCAG AA, otherwise the more readable of white or black. `theme="light | dark | auto"` sets Bootstrap's colour mode on the player.

Keyboard: Space/K play, Left/Right seek 5 s, Up/Down volume, M mute, F fullscreen, N/P next/previous.

## Develop

```
npm install
npm run typecheck && npm test && npm run build
npm run dev          # React demo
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
packages/player  @kanoza/player — the <kanoza-player> web component (Phase 1)
packages/react   @kanoza/react — React wrapper (Phase 1)
packages/vue     @kanoza/vue — Vue 3 wrapper (Phase 3)
packages/angular @kanoza/angular — Angular standalone component (Phase 3)
server/video-api @kanoza/video-api — folder listing + signed URLs for Azure, S3, GCS (Phase 2)
apps/            demo apps (React, Vue, Angular)
```

## License

[Apache-2.0](LICENSE)
