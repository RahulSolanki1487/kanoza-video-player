import type { EngineEvents, EngineOptions, PlaybackEngine, QualityLevel, VideoSource } from '../types.js';

/** Plays progressive files (MP4/WebM) and, on Safari/iOS, native HLS. Has no quality levels. */
export class NativeEngine implements PlaybackEngine {
  readonly name: string;
  private video: HTMLVideoElement | null = null;
  private live = false;

  constructor(name = 'native') {
    this.name = name;
  }

  async attach(video: HTMLVideoElement, source: VideoSource, options: EngineOptions, events: EngineEvents): Promise<void> {
    this.video = video;
    this.live = source.live ?? false;
    video.crossOrigin = options.withCredentials ? 'use-credentials' : 'anonymous';
    video.addEventListener('error', () => {
      events.onError({ code: 'MEDIA_ERROR', message: 'The browser could not play this video.', recoverable: true });
    }, { once: true });
    video.src = source.src;
    video.load();
    video.addEventListener('durationchange', () => {
      if (video.duration === Infinity) this.live = true;
    });
  }

  getLevels(): QualityLevel[] { return []; }
  getCurrentLevel(): number { return -1; }
  isAutoLevel(): boolean { return true; }
  setLevel(): void { /* no levels on a single file */ }
  isLive(): boolean { return this.live; }

  seekToLiveEdge(): void {
    const v = this.video;
    if (!v) return;
    const end = v.seekable.length ? v.seekable.end(v.seekable.length - 1) : v.duration;
    if (Number.isFinite(end)) v.currentTime = end;
  }

  destroy(): void {
    const v = this.video;
    if (v) {
      v.removeAttribute('src');
      v.load();
    }
    this.video = null;
  }
}
