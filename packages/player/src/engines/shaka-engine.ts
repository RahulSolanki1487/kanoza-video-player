import type shakaNs from 'shaka-player';
import { policyFor } from '../core/reconnect.js';
import type { EngineEvents, EngineStats, EngineOptions, PlaybackEngine, QualityLevel, VideoSource } from '../types.js';
import { DATA_SAVER_MAX_HEIGHT } from './hls-engine.js';

type Shaka = typeof shakaNs;
type ShakaPlayer = InstanceType<Shaka['Player']>;
interface ShakaTrack { id: number; height: number | null; bandwidth: number; active: boolean }

/** Maps Shaka variant tracks into the engine-neutral shape, tallest first. Duplicate heights keep the best bitrate. */
export function toShakaLevels(tracks: readonly ShakaTrack[]): QualityLevel[] {
  const best = new Map<number, ShakaTrack>();
  for (const t of tracks) {
    const h = t.height ?? 0;
    const prev = best.get(h);
    if (!prev || t.bandwidth > prev.bandwidth) best.set(h, t);
  }
  return [...best.values()]
    .map((t) => ({
      id: t.id,
      height: t.height ?? 0,
      bitrate: t.bandwidth,
      label: t.height ? `${t.height}p` : `${Math.round(t.bandwidth / 1000)} kbps`,
    }))
    .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate);
}

/** Shaka Player engine for DASH; the library loads with `import()` only when a `.mpd` plays. */
export class ShakaEngine implements PlaybackEngine {
  readonly name = 'shaka';
  private player: ShakaPlayer | null = null;
  private video: HTMLVideoElement | null = null;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private liveHint = false;
  private auto = true;

  async attach(video: HTMLVideoElement, source: VideoSource, options: EngineOptions, events: EngineEvents): Promise<void> {
    let shaka: Shaka;
    try {
      shaka = (await import('shaka-player')).default;
      shaka.polyfill.installAll();
    } catch {
      events.onError({ code: 'ENGINE_LOAD_FAILED', message: 'Could not load the DASH engine.', recoverable: true });
      return;
    }
    if (!shaka.Player.isBrowserSupported()) {
      events.onError({ code: 'UNSUPPORTED_FORMAT', message: "DASH can't play in this browser.", recoverable: false });
      return;
    }
    this.video = video;
    this.liveHint = source.live ?? false;
    const player = new shaka.Player();
    this.player = player;
    await player.attach(video);

    const maxHeight = options.dataSaver ? Math.min(options.abr.maxHeight ?? Infinity, DATA_SAVER_MAX_HEIGHT) : options.abr.maxHeight;
    player.configure({
      abr: { enabled: true, restrictToElementSize: options.abr.capToPlayerSize ?? true },
      ...(maxHeight && Number.isFinite(maxHeight) ? { restrictions: { maxHeight } } : {}),
    });

    const net = player.getNetworkingEngine();
    net?.registerRequestFilter((_type, request) => {
      request.allowCrossSiteCredentials = Boolean(options.withCredentials);
      const headers = options.requestHeaders?.(request.uris[0] ?? '');
      if (headers) Object.assign(request.headers, headers);
    });

    // A segment downloaded again: the connection is back, even if playback never stalled.
    net?.registerResponseFilter((type) => {
      if (type === shaka.net.NetworkingEngine.RequestType.SEGMENT && this.retries > 0) {
        this.retries = 0;
        events.onReconnecting?.(false);
      }
    });

    const publishLevels = () => events.onLevels(toShakaLevels(player.getVariantTracks()));
    player.addEventListener('trackschanged', publishLevels);
    player.addEventListener('adaptation', () => {
      const active = player.getVariantTracks().find((t) => t.active);
      if (active) events.onLevelChange(active.id);
    });
    video.addEventListener('playing', () => {
      if (this.retries > 0) { this.retries = 0; events.onReconnecting?.(false); }
    });
    player.addEventListener('error', (e) => {
      const detail = (e as unknown as { detail: { severity: number; category: number } }).detail;
      if (detail.severity !== shaka.util.Error.Severity.CRITICAL) return;
      const network = detail.category === shaka.util.Error.Category.NETWORK;
      const live = this.liveHint || player.isLive();
      const delay = policyFor(live).delayFor(this.retries + 1);
      if (network && delay !== null) {
        this.retries += 1;
        if (live) events.onReconnecting?.(true);
        this.retryTimer = setTimeout(() => { void this.retry(source); }, delay);
        return;
      }
      events.onError(live && network
        ? { code: 'STREAM_ENDED', message: 'The stream has ended or is unavailable.', recoverable: true }
        : { code: network ? 'NETWORK_ERROR' : 'MEDIA_ERROR', message: network ? 'Check your connection.' : 'This video could not be decoded.', recoverable: true });
    });

    try {
      await player.load(source.src);
      publishLevels();
    } catch {
      // Initial load failures arrive through the 'error' event above.
    }
  }

  private async retry(source: VideoSource): Promise<void> {
    const player = this.player;
    if (!player) return;
    try {
      player.retryStreaming() || await player.load(source.src);
    } catch { /* next error event schedules another attempt */ }
  }

  getLevels(): QualityLevel[] { return this.player ? toShakaLevels(this.player.getVariantTracks()) : []; }
  getCurrentLevel(): number { return this.player?.getVariantTracks().find((t) => t.active)?.id ?? -1; }
  isAutoLevel(): boolean { return this.auto; }

  setLevel(id: number | 'auto'): void {
    const p = this.player;
    if (!p) return;
    if (id === 'auto') { this.auto = true; p.configure({ abr: { enabled: true } }); return; }
    const track = p.getVariantTracks().find((t) => t.id === id);
    if (!track) return;
    this.auto = false;
    p.configure({ abr: { enabled: false } });
    p.selectVariantTrack(track, true);
  }

  getStats(): EngineStats { return { bandwidthBps: this.player?.getStats().estimatedBandwidth }; }
  isLive(): boolean { return this.player?.isLive() ?? false; }

  seekToLiveEdge(): void {
    if (this.video && this.player) this.video.currentTime = this.player.seekRange().end;
  }

  destroy(): void {
    clearTimeout(this.retryTimer);
    void this.player?.destroy();
    this.player = null;
    this.video = null;
  }
}
