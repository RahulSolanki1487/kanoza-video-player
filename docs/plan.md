# Kanoza v1 — Delivery Plan

As of 27 Nov 2026 · Owner: Rahul

Kanoza v1 ships in five phases over about 8 weeks with one developer and Claude. Each phase ends with a gate: working code in the demo app, tests passing, and a check against the approved designs in [`docs/design/`](design/README.md).

> This file is the source of truth for the plan. Tick items here in PRs as they land. (Drafted in the doc [Kanoza v1 — Delivery Plan](https://claude.ai/artifact/DxcR5Rfa7P1XK5WsPVtCNs).)

## At a glance

```mermaid
flowchart LR
  P0["Phase 0<br/>Done<br/>Setup, design"]:::done --> P1["Phase 1<br/>Week 1–2<br/>Core player"]
  P1 -->|Gate 1| P2["Phase 2<br/>Week 3–4<br/>Folder playlist"]
  P2 -->|Gate 2| P3["Phase 3<br/>Week 5–6<br/>Full coverage"]
  P3 -->|Gate 3| P4["Phase 4<br/>Week 7–8<br/>Hardening"]
  P4 -->|v1.0 on npm| V2["v2<br/>After 1.0<br/>RTMP live"]:::later
  classDef done fill:#d1e7dd,stroke:#198754;
  classDef later stroke-dasharray: 4 4;
```

Each gate means: you try the demo, and the next phase starts only when it passes. Weeks assume one developer working with Claude, with no fixed deadline.

## Phase 0 — Foundation (done)

The research, design and repo setup are finished, on branch `feat/phase-1-core`.

- [x] Research and architecture doc, with RTMP moved to v2 ([architecture.md](architecture.md))
- [x] Name chosen (Kanoza); repo `kanoza-video-player`; Apache-2.0 license
- [x] Screen designs approved and saved in `docs/design/` (desktop, mobile, live, website, states, theming)
- [x] Monorepo with npm workspaces and shared TypeScript config
- [x] CI workflow and PR template in `.github/` (CI is manual-only for now; see the comment in `ci.yml` to turn on push and PR runs)
- [x] Decision records 0001–0004 in [`docs/adr/`](adr/README.md)
- [ ] Push the branch and open the first PR
- [x] Create the free `@kanoza` organization on npm, to reserve the package names

## Phase 1 — Core player (week 1–2)

**Goal:** a working `<kanoza-player>` that plays MP4/WebM and HLS, with the approved Bootstrap UI, theming and a local playlist, usable from plain HTML and React.

**Deliverables**

- [x] Lit element rendered in light DOM, so the host site's Bootstrap theme applies
- [x] Engines: native `<video>` and hls.js (loaded only when a `.m3u8` plays), with automatic quality switching, a size cap and a data-saver cap
- [x] Control bar: play/pause, previous/next, seek, volume, time, quality menu, speed menu, captions, fullscreen
- [x] Theming: 10 `--kanoza-*` CSS variables that fall back to Bootstrap's, `theme="light | dark | auto"`, and white or black text on the accent, whichever is more readable
- [x] Playlist panel: 10 per page, numbered pages, search, `hide-thumbnails`, "Needs conversion" badge, using a playlist from a local array (`StaticProvider`)
- [x] States: buffering, unsupported format, network error with retry, RTMP "not in v1" message, empty folder
- [x] Basic live HLS: LIVE badge, "behind live" readout, Go live button
- [x] Keyboard shortcuts: Space/K, ←/→, ↑/↓, M, F, N/P
- [x] Unit tests for source detection, engine choice, formatting, theme contrast and the playlist sources
- [x] `npm install`, type-check and build pass on your machine
- [x] `@kanoza/react-video-player` wrapper with typed props and events
- [x] React demo app with sample HLS, MP4, an RTMP link (to show the message) and a playlist
- [x] README with quick start and theming guide

**Exit criteria (gate)**

- The demo plays the Mux and Apple HLS test streams and the Google sample MP4 in Chrome, Firefox, Safari and on an iPhone.
- The quality menu shows the stream's levels and switches between them; with Auto, quality drops when DevTools throttles the network to Slow 4G.
- Desktop, mobile and states screens match `docs/design/`.
- `npm test` and `npm run typecheck` pass in CI.

## Phase 2 — Folder playlist from cloud storage (week 3–4)

**Goal:** point the player at a folder in S3, Azure Blob or Google Cloud Storage and get the 10-per-page list, with public URLs by default and signed URLs as an option.

**Deliverables**

- [x] Reference backend `server/video-api` (Node.js + Fastify, TypeScript) serving `GET /api/videos?folder=&page=&pageSize=&cursor=&q=`
- [x] Storage adapters behind one interface: AWS S3 and S3-compatible storage (SeaweedFS, MinIO, Cloudflare R2), Azure Blob, Google Cloud Storage
- [x] Lists video files only, keeps fetching until a page has 10 results, and maps each storage page token to an opaque cursor
- [x] Prefers an HLS `master.m3u8` next to a file when one exists; marks AVI/WMV/FLV as `playable: false`
- [x] `accessMode: public | signed`, with signed links per cloud: S3 presigned URLs, Azure user-delegation SAS, GCS V4 signed URLs
- [x] Player: signed-link refresh before expiry, resuming at the same time ("Refreshing access…" state from the designs)
- [x] Player: `requestHeaders` / `withCredentials` documented for token-protected HLS segments
- [x] Pagination: Prev/Next using page tokens by default, numbered pages when the backend returns a total count
- [x] Docker Compose dev stack with SeaweedFS (S3) and sample videos, so the playlist works locally without a cloud account
- [x] Setup guide: bucket CORS (`Range` header; expose `Content-Range`, `Accept-Ranges`), content types, `+faststart` for MP4s
- [x] Integration tests for each adapter: S3 (SeaweedFS), Azure (Azurite) and GCS (fake-gcs-server) pass locally, and run in a manual CI job. SeaweedFS replaced MinIO because MinIO no longer publishes official images.

**Exit criteria (gate)**

- The demo lists a local S3 (SeaweedFS) folder of 24+ videos, 10 per page, and plays any item when it is clicked.
- The same backend runs unchanged against a real S3 bucket and an Azure container, configured only through environment variables.
- A signed link that expires during playback refreshes without the viewer noticing more than a brief spinner.

## Phase 3 — Full format and framework coverage (week 5–6)

**Goal:** DASH, Angular and Vue, and live streams that hold up when the signal drops.

**Deliverables**

- [x] DASH engine on Shaka Player 5.3.x, loaded only when a `.mpd` plays; same quality menu and events as HLS
- [x] `@kanoza/angular-video-player`: standalone component, `@Input`/`@Output`, engine work running outside Angular's change detection
- [x] `@kanoza/vue-video-player`: Vue 3 wrapper with `v-model:page`, typed events
- [x] One demo app each for Angular and Vue, matching the React demo
- [x] Captions: WebVTT tracks from the source and from HLS manifests, a CC menu to pick a language (HLS-manifest subtitles checked in Chrome, Edge and Firefox against Apple's advanced example)
- [x] Live polish: reconnecting state, "stream ended" state, and a list of live, reconnecting and ended streams in the demo (from the live design)
- [x] Mobile settings button that combines quality, speed and captions, as in the mobile design
- [x] Picture-in-picture button where the browser supports it
- [x] Server-side rendering check: the element registers only in the browser. Verified with plain Node import, Vue server renderer, Angular SSR in plain Node, and real Next.js 15 (App Router) and Nuxt 3 apps installed from packed tarballs: both build and serve the page with HTTP 200. Found and fixed: `@kanoza/react-video-player` needed `'use client'`; hls.js and shaka-player must be installed for bundlers to resolve (README). Not checked: hydration in a real browser (Phase 4 end-to-end tests).

**Exit criteria (gate)**

- The DASH-IF test vectors play with automatic quality switching in Chrome, Firefox and Edge.
- The same player config works in the React, Angular and Vue demos with no framework-specific code in the core.
- A live HLS stream that drops for 20 seconds shows "Reconnecting" and resumes by itself.

## Phase 4 — Hardening and v1.0 release (week 7–8)

**Goal:** prove it works everywhere it claims to, and publish it to npm.

**Deliverables**

- [~] End-to-end tests with Playwright on Chromium, Firefox and WebKit (`e2e/`, 16 tests per browser, all passing locally): play and pause, seek, keyboard shortcuts, speed menu, playlist paging (local array and mocked folder backend with cursors), search, next/previous, theming, and the RTMP, needs-conversion, network-error-with-retry and empty-folder states. Not covered yet: quality switching and live states (reconnecting, ended, signed-link refresh), because Playwright's browsers have no H.264 for HLS test streams; they need a local HLS fixture or branded Chrome.
- [ ] Real-device pass on iPhone (iOS 17+ and one iOS 16 device) and Android Chrome, through BrowserStack or real phones
- [~] Accessibility audit: axe-core (WCAG 2.2 AA plus best practices) runs inside the Playwright suite on Chromium, Firefox and WebKit, over light, dark and the teal brand theme, with menus open, error and empty states, and a phone viewport; keyboard-only tests cover tab order, focus indicators, menus (open on the current entry, arrows, Escape returns focus) and playlist and paging. Fixed: contrast of the active item's subtitle, accessible names that did not contain the visible text (speed, captions), 24px hit areas for the seek bar and page buttons, menu group markup, seek and volume announced as times and percentages, focus ring on the player, reduced-motion spinner. Not done: testing with real screen readers (NVDA, VoiceOver, TalkBack), which axe cannot replace; the audit also skips the `video-caption` rule, because captions come from the author's `tracks`.
- [x] Size budget checked in CI: core without engines is 20.7 KB gzipped including lit (14.9 KB without), budget 30 KB. `npm run size` (after the build) fails if core goes over, or if hls.js or Shaka (181 and 287 KB gzipped) stop being loaded with `import()`. Measured with esbuild on `dist/define.js`; tested by lowering the budget and by adding a static import.
- [ ] Reference transcode job: FFmpeg script and container that turn an uploaded file into an HLS ladder (240p–1080p) plus a poster image
- [x] Numbered paging for large folders: an optional index (SQLite through `node:sqlite`, behind `FolderIndexReader` and `FolderIndexWriter`) kept up to date by storage events (S3/MinIO webhook, Azure Event Grid, Google Pub/Sub push, or a plain `{ events }` body) and a rebuild endpoint ([ADR 0005](adr/0005-folder-index-sqlite.md)). Tested against Azurite, SeaweedFS and fake-gcs-server, and in the three browsers. Not tested: real cloud event delivery (S3, Event Grid, Pub/Sub); the parsers are checked against the documented payload shapes. Redis is not built.
- [x] `kanoza-stats` event with bandwidth, bitrate, buffer and dropped frames, for analytics: every `stats-interval` ms (default 5000; 0 is off) while playing, plus a final sample on pause; `getStats()` on demand; exposed in the React (`onStats`), Vue (`@stats`) and Angular (`(kanozaStats)`) wrappers. Checked in Chromium, Firefox and WebKit on a plain file. Not checked against live HLS and DASH streams in a browser (needs H.264; see the e2e gap above): the engine hooks use hls.js `bandwidthEstimate` and Shaka `getStats().estimatedBandwidth`, which the type checker confirms exist.
- [ ] Docs site (GitHub Pages): getting started per framework, theming, backend setup, live demos
- [x] Release tooling: Changesets for versions and changelog (the four libraries versioned together), publishable manifests (metadata, LICENSE and README per package, Angular published from its package folder), and a manual Release workflow that opens the version pull request and publishes with npm provenance ([releasing.md](setup/releasing.md)). Verified locally: tarball contents, a Node import of the packed Angular package, and a trial 0.1.0 to 1.0.0 version bump (ranges and lockfile). The workflow has since run for real: it opened the version pull request and published all four packages at 1.0.0 with provenance.
- [x] Commit `package-lock.json`; CI switches to `npm ci`
- [x] Publish `@kanoza/player`, `@kanoza/react-video-player`, `@kanoza/angular-video-player` and `@kanoza/vue-video-player` at 1.0.0. The Release workflow first published `@kanoza/react`, `vue` and `angular` (2026-12-09, with provenance; npm held the first publish as a staged release until approved on npmjs.com). Those were renamed to `<framework>-video-player` and the first three unpublished within npm's 72-hour window.

**Exit criteria (gate)**

- All end-to-end tests pass on the three browser engines; no open bugs marked P1.
- A new user can follow the docs from `npm install` to a themed player with a folder playlist in under 15 minutes.
- The packages install and run in a fresh Vite app for each framework.

## v2 — RTMP live and beyond (after v1.0, about 3 weeks)

- [ ] MediaMTX deployment guide (Docker) that takes RTMP in and puts LL-HLS and WebRTC out, with publish/read auth hooks
- [ ] Live quality ladder: FFmpeg next to MediaMTX producing 3–4 renditions
- [ ] `rtmpResolver` option that maps `rtmp://` links to the server's HLS / WebRTC URLs
- [ ] WebRTC (WHEP) engine and `latencyMode: 'realtime'` for under-1-second latency
- [ ] Later ideas, not committed: DRM through Shaka (Widevine, FairPlay, PlayReady), a Video.js v10 skin option, HTTP-FLV via mpegts.js, chapters and thumbnails on the seek bar

## How we work

- **One branch and one PR per phase** (`feat/phase-N-…`). Claude writes and commits locally; you review, push and merge.
- **Every PR:** type-check, unit tests and build in CI; check UI changes against `docs/design/`; update `docs/architecture.md` or add an ADR when a decision changes.
- **Library versions pinned** (hls.js `~1.7.4`, Shaka `~5.3`), with Renovate PRs gated by the end-to-end tests.
- **Gate review at the end of each phase:** you try the demo; we fix or move items before starting the next phase.

## Risks

| Risk | Effect | What we do |
| --- | --- | --- |
| Package installs blocked in Claude's sandbox | Claude can't run the real build | Claude type-checks against local stand-ins; you run `npm install && npm run build` at each gate |
| iOS quirks (ManagedMediaSource, autoplay rules) | Stalls or no autoplay on iPhone | Real-device test from Phase 1; muted autoplay; native fallback |
| Signed HLS segments | Private streams fail after the first file | CDN signed cookies or per-request tokens (Phase 2 guide) |
| Raw uploads that browsers can't play | "Why won't my video play?" support load | Clear "Needs conversion" state now; transcode job in Phase 4 |
| Engine libraries change | Forced upgrades | Engines behind one interface; pinned versions |

## Answered questions (27 Nov 2026)

- **Backend language:** Node.js (Fastify) only. No .NET version.
- **Source videos:** raw MP4s in buckets, not HLS. Players must handle progressive MP4 well (`+faststart`, Range/CORS setup). The quality menu and Auto mode depend on the source: they appear only for adaptive sources (HLS/DASH with several levels) and are hidden for plain MP4, with no error. The FFmpeg transcode job stays in Phase 4.
- **First real end-to-end test cloud:** Azure Blob. Build and verify the Azure adapter (user-delegation SAS) first in Phase 2, then S3 and GCS.
