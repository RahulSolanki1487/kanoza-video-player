import { browserTimers, type Timers } from './refresh-scheduler.js';

/** What an engine can tell about its own network use. Everything is optional. */
export interface EngineStats {
  /** Download bandwidth estimate, in bits per second. */
  bandwidthBps?: number;
}

/** One sample, delivered in the `kanoza-stats` event and by `getStats()`. `null` means "not known". */
export interface PlaybackStats {
  /** Engine playing the source: `native`, `hls.js` or `shaka`. */
  engine: string;
  /** Estimated download bandwidth in bits per second. Not available on plain files. */
  bandwidthBps: number | null;
  /** Bitrate of the rendition being played, in bits per second. Not available on plain files. */
  bitrate: number | null;
  /** Frame height of the video being decoded, in pixels. */
  height: number | null;
  /** Seconds of video buffered ahead of the playhead. */
  bufferAheadSec: number;
  droppedFrames: number | null;
  totalFrames: number | null;
  currentTime: number;
  playbackRate: number;
  live: boolean;
}

interface RangesLike { readonly length: number; start(i: number): number; end(i: number): number }

/** The parts of an `HTMLVideoElement` the sample reads. A fake satisfies this in tests. */
export interface VideoLike {
  readonly buffered: RangesLike;
  readonly currentTime: number;
  readonly playbackRate: number;
  readonly videoHeight: number;
  getVideoPlaybackQuality?(): { droppedVideoFrames: number; totalVideoFrames: number };
}

export interface StatsInput {
  engine: string;
  video: VideoLike;
  live: boolean;
  engineStats?: EngineStats;
  /** The rendition being played, when the engine has levels. */
  level?: { bitrate: number; height: number } | null;
}

/** Seconds buffered from `time` to the end of the range that contains it; 0 when `time` is not buffered. */
export function bufferAhead(ranges: RangesLike, time: number): number {
  const tolerance = 0.1; // a playhead sitting just before a range start still counts as inside it
  for (let i = 0; i < ranges.length; i++) {
    if (time >= ranges.start(i) - tolerance && time <= ranges.end(i)) return Math.max(0, ranges.end(i) - time);
  }
  return 0;
}

const positive = (n: number | undefined | null): number | null => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null);

export function collectStats({ engine, video, live, engineStats, level }: StatsInput): PlaybackStats {
  const quality = video.getVideoPlaybackQuality?.();
  return {
    engine,
    bandwidthBps: positive(engineStats?.bandwidthBps),
    bitrate: positive(level?.bitrate),
    height: positive(level?.height) ?? positive(video.videoHeight),
    bufferAheadSec: bufferAhead(video.buffered, video.currentTime),
    droppedFrames: quality ? quality.droppedVideoFrames : null,
    totalFrames: quality ? quality.totalVideoFrames : null,
    currentTime: video.currentTime,
    playbackRate: video.playbackRate,
    live,
  };
}

/** Calls `sample` every `intervalMs` until stopped. At most one timer is pending. */
export class StatsReporter {
  private handle: unknown;
  private running = false;

  constructor(private readonly timers: Timers = browserTimers) {}

  get active(): boolean { return this.running; }

  start(intervalMs: number, sample: () => void): void {
    this.stop();
    if (!(intervalMs > 0)) return;
    this.running = true;
    const tick = (): void => {
      sample();
      if (this.running) this.handle = this.timers.set(tick, intervalMs);
    };
    this.handle = this.timers.set(tick, intervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.handle !== undefined) this.timers.clear(this.handle);
    this.handle = undefined;
  }
}
