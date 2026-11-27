# 0002 — hls.js and Shaka Player as engines behind one interface

Status: Accepted · 2026-11-27

## Context

Adaptive streaming (HLS, DASH) needs a mature MSE-based client. The licence must be permissive. No player library offers long-term support beyond a short window (Shaka's only LTS branch, 4.16, ends 31 Jan 2027).

## Decision

- **HLS:** hls.js `~1.7.4` (Apache-2.0). It runs on MSE, and on iOS 17.1+ through ManagedMediaSource. Native HLS is the fallback for iOS 16 and older. hls.js is tried before native HLS even where Chrome/Edge 142+ report native support, because native playback can fail on some streams; `prefer-native-hls` reverses the order.
- **DASH:** Shaka Player `~5.3` (Apache-2.0), added in Phase 3.
- **Progressive files:** the browser's own `<video>`.
- Every engine implements `PlaybackEngine` (attach, levels, set level, live edge, destroy) and is loaded with dynamic `import()` only when a source needs it.
- Engine choice is a pure function (`selectEngine`), unit-tested without a browser.

## Alternatives considered

- **dash.js** (BSD-3-Clause) for DASH: a good reference client, but Shaka also covers HLS and DRM if needed later.
- **Video.js VHS:** tied to Video.js v8, which moves to security-only patches in 2027.

## Consequences

- Pinned versions plus the adapter mean an engine can be upgraded or swapped without changing the public API.
- A page that only plays MP4s never downloads hls.js or Shaka.
