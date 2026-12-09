# Kanoza — Research & Architecture

As of 27 Nov 2026 · Owner: Rahul · Originally drafted in the doc [Video Player Library — Research & Architecture](https://claude.ai/artifact/Bgy9pPqwUZuGxkWgKTXsuS); this file is now the source of truth.

## Summary

Kanoza is one framework-agnostic core, `<kanoza-player>`, built as a Lit web component with a pluggable "engine" layer, plus thin Angular, React and Vue wrappers. hls.js plays HLS, Shaka Player plays DASH, the browser's `<video>` plays progressive files, and each engine loads only when needed. The UI is light-DOM markup that uses the host app's Bootstrap 5.3 styles and can be rebranded with `--kanoza-*` CSS variables.

v1 excludes RTMP (moved to v2), which removes all media-server work. One requirement still needs a backend:

- **"All formats":** browsers decode only a few containers and codecs (MP4/H.264/AAC everywhere, WebM/VP9/AV1 on most). MKV, AVI, WMV and raw FLV files must be converted server-side to HLS/CMAF. That conversion also gives bandwidth-based quality switching for files in blob storage.
- **RTMP (v2):** browsers can't play it. In v2 a media server (MediaMTX, MIT) will take RTMP in and re-publish it as LL-HLS and WebRTC. v1 shows "RTMP not supported in this version" for `rtmp://` sources.

Key decisions (details in [`docs/adr/`](adr/README.md)):

| Decision | Choice | Why |
| --- | --- | --- |
| Component model | Lit web component core + 3 thin wrappers | One codebase. React 19 and Angular consume custom elements natively. |
| HLS engine | hls.js `~1.7.4` (Apache-2.0) | Most-used HLS client. LL-HLS, and ManagedMediaSource on iOS 17.1+. |
| DASH engine | Shaka Player `~5.3` (Apache-2.0), Phase 3 | Covers DASH and HLS; DRM-ready if needed later |
| RTMP | Deferred to v2 (MediaMTX → LL-HLS + WebRTC) | Removes server ops from v1; adding it later is a new engine, not an API change |
| Folder listing | Backend API → S3 / Azure Blob / GCS adapters, 10 per page | Keeps storage keys off the browser. Cloud-agnostic. |
| Access | Public URLs by default; signed URLs optional, issued by the backend | Matches the requirement |
| UI | Bootstrap 5.3, light DOM, `--kanoza-*` tokens, `theme` attribute | Inherits the host theme; any brand can override it. Bootstrap 6 is still alpha. |
| License | Apache-2.0 | Explicit patent grant; matches hls.js and Shaka |

No player library offers multi-year LTS (Shaka's only LTS branch, v4.16, ends 31 Jan 2027). Stability comes from pinning exact versions behind an engine adapter, so an engine can be upgraded or swapped without changing the public API.

## Requirements and how they're met

Live HLS/DASH links from any source (camera vendors, cloud streaming services) play in v1; only RTMP waits for v2.

| Requirement | How it's met | Where it runs |
| --- | --- | --- |
| Play from a URL in blob storage, S3 or any storage account | Native `<video>` for MP4/WebM, or hls.js / Shaka for a manifest. Needs CORS on the bucket. | Browser |
| Play an RTMP URL | v2: MediaMTX re-publishes RTMP as LL-HLS and WebRTC. v1 shows "RTMP not supported in this version". | v2 |
| Play based on network bandwidth | ABR inside hls.js and Shaka. Needs a multi-bitrate ladder (HLS/DASH); a single MP4 can't adapt. | Encoder + browser |
| Support all online video formats | Probe with `canPlayType`; flag AVI/WMV/FLV as "Needs conversion"; convert server-side. | Browser + transcode job |
| Adaptive streaming (HLS/DASH) | hls.js for HLS, Shaka for DASH, native HLS on iOS 16 and older | Browser |
| List a folder's videos, 10 per page with pagination | Backend lists the storage prefix and returns pages of 10 | Backend API |
| Click a list item to play it | Playlist emits `kanoza-select`; the core loads that source | Browser |
| Bootstrap design standard | Bootstrap 5.3 classes in light DOM; dark mode through `theme` / `data-bs-theme` | Browser |
| Public by default, signed URLs optional | Backend returns short-lived URLs in signed mode; player refreshes before expiry | Backend API |
| Optional thumbnails | `hide-thumbnails` attribute (React: `hideThumbnails`) | Browser |
| Customisable colours and theme | `--kanoza-*` CSS variables falling back to Bootstrap variables | Browser |

What plays natively:

| Container / codec | Chrome / Edge / Firefox | Safari macOS / iOS | Plan |
| --- | --- | --- | --- |
| MP4 · H.264 + AAC | Yes | Yes | Play directly |
| WebM · VP9 / AV1 + Opus | Yes | Partial (device-dependent) | Play directly; offer MP4 fallback |
| MP4 · HEVC (H.265) | Hardware-dependent | Yes | Probe; fall back to H.264 rendition |
| HLS (.m3u8) | hls.js (native in Chrome / Edge 142+) | Native, or hls.js via ManagedMediaSource | Engine |
| DASH (.mpd) | Shaka | Shaka on MSE / MMS devices | Engine |
| MOV | Often (if H.264 inside) | Yes | Probe |
| MKV, AVI, WMV, FLV, 3GP files | No / unreliable | No | Convert to HLS/CMAF |

## Library comparison

### Playback engines

| Library | Latest (Nov 2026) | License | Formats | Role |
| --- | --- | --- | --- | --- |
| [hls.js](https://github.com/video-dev/hls.js) | 1.7.4 (28 Oct 2026) | Apache-2.0 | HLS, LL-HLS, fMP4/TS | **Primary HLS engine** |
| [Shaka Player](https://github.com/shaka-project/shaka-player) | 5.3.x (maintains 5.3, 5.2, 4.16 LTS to 31 Jan 2027, 4.15) | Apache-2.0 | DASH, HLS, MSS | **DASH engine** (Phase 3) |
| [dash.js](https://reference.dashif.org/) | 5.2.1 (17 Aug 2026) | BSD-3-Clause | DASH | Alternative if only DASH is needed |
| [mpegts.js](https://github.com/xqq/mpegts.js) | 1.8.x | Apache-2.0 | HTTP-FLV, MPEG-TS live | Possible v2 plug-in |
| Native `<video>` | — | — | MP4, WebM, native HLS | Progressive files; iOS 16 and older |

### UI frameworks considered

| Library | Status | Verdict |
| --- | --- | --- |
| [Video.js v10](https://videojs.org/blog) | 10.0.0 GA on 1 Oct 2026; rewrite merging Plyr, Vidstack and Media Chrome; HTML + React only | Strong future option; too new and not Bootstrap-styled. Revisit for v2. |
| Video.js v8 | Maintenance; security patches only from 2027 | Avoid for new work |
| Plyr / Vidstack / Media Chrome | Teams moved to Video.js v10 | Avoid |
| **Own Lit core (chosen)** | We control it | Bootstrap-native UI, playlist built in, engines swappable |

## Architecture

```mermaid
flowchart TB
  subgraph Wrappers
    A[Angular wrapper] & R[React wrapper] & V[Vue wrapper] & J[Plain JS / CDN]
  end
  subgraph Core["kanoza-player core · Lit, light DOM"]
    PC[Playlist controller<br/>providers, paging]
    UI[Bootstrap UI<br/>controls, list, states]
    PL[Player controller<br/>engine choice, quality, events]
  end
  subgraph Engines["Engines · loaded on demand"]
    H[hls.js] & S[Shaka · Phase 3] & N[Native video] & W[WHEP · v2]
  end
  A & R & V & J --> Core
  PC -->|list + sign| API[Backend API<br/>/api/videos]
  API --> ST[(S3 / Azure Blob / GCS)]
  PL --> Engines
  ST -. media files .-> Engines
  MS[MediaMTX · v2] -. LL-HLS / WHEP .-> Engines
  ENC[RTMP encoder · v2] -. RTMP .-> MS
```

The playlist controller fetches pages from your backend. The player controller hands each selected source to the engine that fits it. Media bytes come straight from storage or the CDN; in v2, live RTMP streams arrive through the media server.

| Package | Contents | Depends on |
| --- | --- | --- |
| `@kanoza/player` | Lit element, engines, providers, styles, TypeScript types | lit, hls.js (lazy-loaded); Shaka in Phase 3 |
| `@kanoza/react-video-player` | `createComponent` wrapper | `@kanoza/player`, `@lit/react` |
| `@kanoza/angular-video-player` | Standalone component (Phase 3) | `@kanoza/player` |
| `@kanoza/vue-video-player` | `defineComponent` wrapper (Phase 3) | `@kanoza/player` |
| `apps/demo-*` | One demo app per framework | wrappers |
| `server/video-api` | Reference listing + signing service (Phase 2) | cloud SDKs |

Bootstrap is a peer dependency, not bundled: the host app loads it once and the player inherits that theme.

## Source handling and ABR

### Engine selection (first match wins)

1. `type` given explicitly in the source object.
2. `rtmp://` / `rtmps://` → "RTMP not supported in this version" (v1).
3. URL path ends `.m3u8` (ignoring the query string, so signed URLs work) → **HLS**: hls.js when MSE is available; otherwise native HLS (iOS 16 and older). hls.js stays first even where Chrome/Edge 142+ report native HLS, because native can fail on some streams; `prefer-native-hls` switches the order.
4. `.mpd` → **DASH** via Shaka (Phase 3).
5. AVI / WMV / FLV, or `playable: false` from the backend → "Needs conversion".
6. Anything else → **native `<video>`**, after a `canPlayType` probe.

Every engine implements one interface, so the core never touches library APIs directly:

```ts
interface PlaybackEngine {
  readonly name: string;
  attach(video: HTMLVideoElement, source: VideoSource, options: EngineOptions): Promise<void>;
  getLevels(): QualityLevel[];
  getCurrentLevel(): number;
  isAutoLevel(): boolean;
  setLevel(id: number | 'auto'): void;
  seekToLiveEdge(): void;
  destroy(): void;
}
```

### Bandwidth-based playback

- **Default: Auto.** hls.js and Shaka estimate throughput and switch renditions.
- **Cap to player size** (`capLevelToPlayerSize` in hls.js; `restrictToElementSize` in Shaka), so a small player never fetches 1080p.
- **Respect data saver.** When `navigator.connection.saveData` is true (Chromium only), cap at 480p.
- **Manual override.** The quality menu lists Auto plus every level; picking one locks it until the user returns to Auto.
- **Stats:** `kanoza-stats` carries `{ engine, bandwidthBps, bitrate, height, bufferAheadSec, droppedFrames, totalFrames, currentTime, playbackRate, live }`. It fires every `stats-interval` ms (default 5000, `0` turns it off, minimum 500) while the video plays, plus one final sample on pause. `getStats()` returns the same object on demand. Unknown values are `null`: plain files have no `bandwidthBps` or `bitrate`, and `droppedFrames` is `null` where the browser has no playback-quality API. Engines report bandwidth through the optional `getStats()` on `PlaybackEngine` (hls.js `bandwidthEstimate`, Shaka `estimatedBandwidth`); the rest comes from the `<video>` element.

### RTMP via a media server (v2)

The browser never sees `rtmp://`. The encoder (OBS, a camera, FFmpeg) pushes RTMP to the media server, which republishes it as LL-HLS for scale and WebRTC (WHEP) for sub-second latency.

| Server | License | Out | Fit |
| --- | --- | --- | --- |
| [MediaMTX](https://github.com/bluenviron/mediamtx) | MIT | LL-HLS, WebRTC (WHEP), RTSP, SRT | **Recommended.** Single binary; REST API, auth hooks, metrics |
| [SRS](https://github.com/ossrs/srs) | MIT | HLS, DASH, HTTP-FLV, WebRTC | Good alternative |
| [OvenMediaEngine](https://github.com/OvenMediaLabs/OvenMediaEngine) | AGPL-3.0 | LL-HLS, WebRTC | Fails the permissive-license rule |
| Managed (AWS IVS, Cloudflare Stream, Mux) | Commercial | LL-HLS / WebRTC | Zero-ops; per-minute cost |

Live ABR needs transcoding: MediaMTX passes renditions through but doesn't build a ladder, so add an FFmpeg sidecar. Latency budget: standard HLS ~10–30 s, LL-HLS ~2–5 s, WebRTC under 1 s.

## Folder playlist and storage

The player never talks to storage APIs directly. It calls one backend endpoint; the backend lists the folder through a per-cloud adapter and returns 10 items with playable URLs.

```http
GET /api/videos?folder=projects/demo/&page=1&pageSize=10&cursor=<opaque>&q=<search>
```

```json
{
  "items": [
    {
      "id": "projects/demo/intro.mp4",
      "title": "intro",
      "src": "https://cdn.example.com/projects/demo/intro/master.m3u8",
      "type": "hls",
      "poster": "https://cdn.example.com/projects/demo/intro.jpg",
      "durationSec": 214,
      "playable": true,
      "expiresAt": null
    }
  ],
  "page": 1,
  "pageSize": 10,
  "nextCursor": "eyJrIjoi…",
  "totalCount": 137
}
```

In the core this is a `PlaylistProvider` interface: `HttpProvider` (the contract above, default when `folder` is set), `StaticProvider` (an array from the app), or your own.

| Store | List call | Page size | Continuation | Folder filter |
| --- | --- | --- | --- | --- |
| AWS S3 / S3-compatible | `ListObjectsV2` | `MaxKeys=10` | `ContinuationToken` / `NextContinuationToken` | `Prefix` + `Delimiter=/` |
| Azure Blob Storage | List Blobs | `maxresults=10` | `marker` / `NextMarker` | `prefix` + `delimiter=/` |
| Google Cloud Storage | `objects.list` | `maxResults=10` | `pageToken` / `nextPageToken` | `prefix` + `delimiter=/` |

Storage APIs can't filter by extension, so the backend keeps fetching until it has 10 videos or the listing ends. All three clouds page by cursor and return no total: the player shows Prev/Next by default and numbered pages when the backend provides `totalCount` (from the optional folder index below).

**Folder index (optional).** With `INDEX_PATH` set, the backend keeps each folder's video files in SQLite (`node:sqlite`) behind two small interfaces, `FolderIndexReader` and `FolderIndexWriter`. A scanned folder is served from the index: the response has `totalCount`, `page` picks the page (any page, not only the next), and `nextCursor` is an index cursor. A folder that has not been scanned yet falls back to the cursor listing while a scan runs in the background. The index stays current through `POST /api/index/events` (S3/MinIO, Azure Event Grid, Google Pub/Sub or a plain `{ events }` body; one parser per format, registered in `folder-index/events.ts`) and `POST /api/index/rebuild?folder=`; both need `INDEX_EVENTS_TOKEN`. See [ADR 0005](adr/0005-folder-index-sqlite.md) and the [setup guide](setup/storage.md#6-paging).

**Signed URLs:** S3 presigned (SigV4), Azure user-delegation SAS, GCS V4 signed. Signing the `.m3u8` doesn't sign its segments: use CDN signed cookies/tokens on a path prefix, a manifest-rewriting proxy, or `requestHeaders` to add a token to every request.

**Storage checklist:** CORS allowing `GET, HEAD` and the `Range` header, exposing `Content-Length, Content-Range, Accept-Ranges`; correct `Content-Type` on upload; MP4s with `-movflags +faststart`; a CDN in front; a poster per video.

## UI and public API

The approved screens are in [`docs/design/`](design/README.md). The UI is plain Bootstrap 5.3 markup in light DOM, because Bootstrap's global CSS can't reach inside a shadow DOM.

```html
<kanoza-player
  folder="courses/onboarding/"
  page-size="10"
  theme="auto"
  hide-thumbnails
  autoplay-next>
</kanoza-player>
```

| Property / attribute | Type | Default | Purpose |
| --- | --- | --- | --- |
| `src` / `source` | `string` / `VideoSource` | — | Single video |
| `items` | `PlaylistItem[]` | — | Playlist from the app |
| `folder`, `provider-url` | `string` | `/api/videos` | Folder playlist through the backend |
| `provider` | `PlaylistProvider` | — | Custom listing source |
| `page-size` | `number` | `10` | Items per page |
| `hide-thumbnails` | `boolean` | `false` | Opt out of playlist thumbnails |
| `theme` | `'light' \| 'dark' \| 'auto'` | inherit | Colour mode |
| `latency-mode` | `'standard' \| 'low'` | `'standard'` | Live HLS tuning; `'realtime'` (WebRTC) in v2 |
| `abr` | `{ startLevel, capToPlayerSize, maxHeight }` | auto, true, — | Bandwidth behaviour |
| `with-credentials`, `requestHeaders` | `boolean`, `(url) => headers` | — | Auth for segment requests |
| `autoplay`, `muted`, `autoplay-next` | `boolean` | `false` | Playback behaviour |
| `rtmpResolver` (v2) | `(url) => VideoSource` | — | Reserved |

| Methods | Events |
| --- | --- |
| `play()`, `pause()`, `seek(t)`, `seekToLive()` | `kanoza-ready`, `kanoza-play`, `kanoza-pause`, `kanoza-ended` |
| `load(source)`, `next()`, `previous()`, `selectIndex(i)` | `kanoza-source-change`, `kanoza-select` |
| `goToPage(n)`, `refresh()` | `kanoza-page-change` |
| `getQualities()`, `setQuality(id \| 'auto')` | `kanoza-levels`, `kanoza-quality-change` |
| `getStats()` | `kanoza-stats` |
| `refreshTheme()` | `kanoza-error` |

### Theme tokens

| Variable | Styles | Default |
| --- | --- | --- |
| `--kanoza-accent` | Play button, progress, active item, current page | `var(--bs-primary)` |
| `--kanoza-accent-contrast` | Text and icons on the accent | auto (white or black) |
| `--kanoza-bg` | Player and playlist background | `var(--bs-body-bg)` |
| `--kanoza-surface` | Control bar and list header | `var(--bs-tertiary-bg)` |
| `--kanoza-text` | Main text and icons | `var(--bs-body-color)` |
| `--kanoza-muted` | Times, file details, counts | `var(--bs-secondary-color)` |
| `--kanoza-border` | Borders and dividers | `var(--bs-border-color)` |
| `--kanoza-radius` | Corner radius | `var(--bs-border-radius)` |
| `--kanoza-font` | Font family | inherit |
| `--kanoza-video-bg` | Area behind the video | `#000` |

## Platforms

| Platform | HLS path | DASH | Watch-outs |
| --- | --- | --- | --- |
| Chrome / Edge desktop | hls.js (MSE) | Shaka | Native HLS since 142: keep hls.js first |
| Firefox desktop | hls.js (MSE) | Shaka | No HEVC |
| Safari macOS | hls.js or native | Shaka | Prefer native for FairPlay if DRM is added |
| iPhone, iOS 17.1+ | hls.js via ManagedMediaSource, or native | Shaka (MMS) | MMS evicts buffer on its own; `playsinline`, muted autoplay |
| iPhone, iOS 16 and older | Native `<video>` only | Not supported | Quality menu can't be controlled |
| Android Chrome | hls.js (MSE) | Shaka | Data-saver cap |

## Sources

- [hls.js deep dive — version, ABR options, ManagedMediaSource, Chrome 142 native HLS](https://www.forasoft.com/learn/video-streaming/articles-streaming/hls-js-deep-dive)
- [Shaka Player maintained branches](https://www.github.com/shaka-project/shaka-player/blob/main/maintained-branches.md)
- [dash.js release list](https://reference.dashif.org/)
- [Video.js v10 stable](https://videojs.org/blog) · [Video.js 8 support plan](https://videojs.org/docs/framework/html/concepts/v10-roadmap)
- [MediaMTX](https://github.com/bluenviron/mediamtx) · [SRS](https://github.com/ossrs/srs) · [OvenMediaEngine license](https://en.wikipedia.org/wiki/OvenMediaEngine)
- [mpegts.js](https://github.com/xqq/mpegts.js)
- [Bootstrap 5.3.9 release](https://www.linuxcompatible.org/story/bootstrap-539-released-new-modalxxl-size-and-hardened-npm-publishing/)
- [React 19 custom element support](https://bradfrost.com/?p=21652)
