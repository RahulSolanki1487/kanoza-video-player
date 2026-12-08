import type Hls from 'hls.js';
import type { ErrorData, Level } from 'hls.js';
import { policyFor } from '../core/reconnect.js';
import type { EngineEvents, EngineStats, EngineOptions, PlaybackEngine, QualityLevel, VideoSource } from '../types.js';

/** Maps hls.js levels into the engine-neutral shape. */
export function toQualityLevels(levels: readonly Pick<Level, 'height' | 'bitrate'>[]): QualityLevel[] {
  return levels
    .map((l, id) => ({
      id,
      height: l.height || 0,
      bitrate: l.bitrate || 0,
      label: l.height ? `${l.height}p` : `${Math.round((l.bitrate || 0) / 1000)} kbps`,
    }))
    .sort((a, b) => b.height - a.height || b.bitrate - a.bitrate);
}

/** Highest level index allowed by `maxHeight`, or -1 for no cap. */
export function capLevelIndex(levels: readonly Pick<Level, 'height'>[], maxHeight: number | undefined): number {
  if (!maxHeight) return -1;
  let best = -1;
  levels.forEach((l, i) => {
    if (l.height && l.height <= maxHeight && (best === -1 || l.height >= (levels[best]?.height ?? 0))) best = i;
  });
  return best;
}

export const DATA_SAVER_MAX_HEIGHT = 480;

/** hls.js engine; the library is loaded with `import()` only when an HLS source plays. */
export class HlsEngine implements PlaybackEngine {
  readonly name = 'hls.js';
  private hls: Hls | null = null;
  private video: HTMLVideoElement | null = null;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private liveHint = false;

  async attach(video: HTMLVideoElement, source: VideoSource, options: EngineOptions, events: EngineEvents): Promise<void> {
    let HlsCtor: typeof Hls;
    try {
      HlsCtor = (await import('hls.js')).default;
    } catch {
      events.onError({ code: 'ENGINE_LOAD_FAILED', message: 'Could not load the HLS engine.', recoverable: true });
      return;
    }
    this.video = video;
    this.liveHint = source.live ?? false;
    const maxHeight = options.dataSaver ? Math.min(options.abr.maxHeight ?? Infinity, DATA_SAVER_MAX_HEIGHT) : options.abr.maxHeight;
    const hls = new HlsCtor({
      capLevelToPlayerSize: options.abr.capToPlayerSize ?? true,
      lowLatencyMode: options.latencyMode === 'low',
      xhrSetup: (xhr, url) => {
        xhr.withCredentials = Boolean(options.withCredentials);
        const headers = options.requestHeaders?.(url);
        if (headers) for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
      },
    });
    this.hls = hls;

    hls.on(HlsCtor.Events.MANIFEST_PARSED, (_e, data) => {
      const cap = capLevelIndex(data.levels, maxHeight);
      if (cap >= 0) hls.autoLevelCapping = cap;
      events.onLevels(toQualityLevels(data.levels));
    });
    hls.on(HlsCtor.Events.LEVEL_SWITCHED, (_e, data) => events.onLevelChange(data.level));
    hls.on(HlsCtor.Events.FRAG_LOADED, () => {
      if (this.retries > 0) events.onReconnecting?.(false);
      this.retries = 0;
    });
    hls.on(HlsCtor.Events.ERROR, (_e, data: ErrorData) => {
      if (!data.fatal) return;
      const live = this.liveHint || this.isLive();
      const network = data.type === HlsCtor.ErrorTypes.NETWORK_ERROR;
      const delay = policyFor(live).delayFor(this.retries + 1);
      if (delay !== null && (network || data.type === HlsCtor.ErrorTypes.MEDIA_ERROR)) {
        this.retries += 1;
        if (network) {
          if (live) events.onReconnecting?.(true);
          this.retryTimer = setTimeout(() => hls.startLoad(), delay);
        } else {
          hls.recoverMediaError();
        }
        return;
      }
      events.onError(live && network
        ? { code: 'STREAM_ENDED', message: 'The stream has ended or is unavailable.', recoverable: true }
        : {
            code: network ? 'NETWORK_ERROR' : 'MEDIA_ERROR',
            message: network ? 'Check your connection.' : 'This video could not be decoded.',
            recoverable: true,
          });
    });

    hls.attachMedia(video);
    hls.loadSource(source.src);
  }

  getLevels(): QualityLevel[] {
    return this.hls ? toQualityLevels(this.hls.levels) : [];
  }
  getCurrentLevel(): number { return this.hls?.currentLevel ?? -1; }
  isAutoLevel(): boolean { return this.hls ? this.hls.autoLevelEnabled : true; }
  setLevel(id: number | 'auto'): void {
    if (this.hls) this.hls.currentLevel = id === 'auto' ? -1 : id;
  }
  getStats(): EngineStats { return { bandwidthBps: this.hls?.bandwidthEstimate }; }
  isLive(): boolean { return Boolean(this.hls?.levels[this.hls.currentLevel >= 0 ? this.hls.currentLevel : 0]?.details?.live); }
  seekToLiveEdge(): void {
    const pos = this.hls?.liveSyncPosition;
    if (this.video && pos !== null && pos !== undefined) this.video.currentTime = pos;
  }
  destroy(): void {
    clearTimeout(this.retryTimer);
    this.hls?.destroy();
    this.hls = null;
    this.video = null;
  }
}
