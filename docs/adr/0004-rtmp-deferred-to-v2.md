# 0004 — RTMP deferred to v2; live HLS/DASH from any source in v1

Status: Accepted · 2026-11-27

## Context

Browsers can't play RTMP. Supporting it requires a media server that takes RTMP in and republishes it as LL-HLS or WebRTC, plus transcoding for a quality ladder. That is the only part of v1 that needed servers to run and monitor.

## Decision

- v1 does not support RTMP. An `rtmp://` source shows "RTMP streams aren't supported yet" and fires `kanoza-error` with code `RTMP_NOT_SUPPORTED`.
- v1 **does** play live HLS/DASH links from any source (camera vendors, cloud streaming services): LIVE badge, "behind live" readout, Go live button, reconnect handling.
- v2 adds MediaMTX (MIT), an FFmpeg live ladder, an `rtmpResolver` option and a WebRTC (WHEP) engine. The engine interface and the reserved `rtmpResolver` name keep this a non-breaking addition.

## Alternatives considered

- **RTMP in v1 with MediaMTX:** about a fifth more work, plus server operations and the hardest testing (low-latency live on iPhone).
- **A managed live service** (AWS IVS, Cloudflare Stream, Mux): zero ops but a per-minute cost; still an option for v2.

## Consequences

- v1 ships sooner with no server to operate.
- Clients who need RTMP before v2 must convert their stream to HLS themselves.
