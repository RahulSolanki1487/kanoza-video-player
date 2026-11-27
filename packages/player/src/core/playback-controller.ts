import { detectCapabilities, selectEngine, type Capabilities } from './source.js';
import type { EngineRegistry } from '../engines/engine-registry.js';
import type { EngineEvents, EngineOptions, PlaybackEngine, PlayerError, QualityLevel, VideoSource } from '../types.js';

export interface PlaybackListener extends EngineEvents {
  onRejected(error: PlayerError): void;
}

const REJECTION_MESSAGES = {
  rtmp: { code: 'RTMP_NOT_SUPPORTED', message: "RTMP streams aren't supported yet. Use an HLS (.m3u8) or DASH (.mpd) link for this stream. RTMP support is planned for v2.", recoverable: false },
  'needs-conversion': { code: 'NEEDS_CONVERSION', message: 'Convert it to MP4 (H.264) or HLS to play it here.', recoverable: false },
  unsupported: { code: 'UNSUPPORTED_FORMAT', message: "This video can't play in this browser.", recoverable: false },
} as const;

/**
 * Owns the active engine for one `<video>`: picks it, attaches it, tears it down.
 * Knows nothing about the UI.
 */
export class PlaybackController {
  private engine: PlaybackEngine | null = null;
  private token = 0;

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly registry: EngineRegistry,
    private readonly getCapabilities: (video: HTMLVideoElement) => Capabilities = detectCapabilities,
  ) {}

  get current(): PlaybackEngine | null { return this.engine; }

  async load(source: VideoSource, options: EngineOptions, listener: PlaybackListener): Promise<void> {
    this.unload();
    const token = ++this.token;
    const decision = selectEngine(source, this.getCapabilities(this.video));
    if (!decision.ok) {
      const base = REJECTION_MESSAGES[decision.reason];
      const message = decision.reason === 'needs-conversion'
        ? `“${source.title ?? source.src}” is ${decision.format ? `${/^[AEIOU]/.test(decision.format) ? 'an' : 'a'} ${decision.format}` : 'a'} file. ${base.message}`
        : decision.reason === 'unsupported' && decision.format
          ? `${decision.format} can't play in this browser.`
          : base.message;
      listener.onRejected({ code: base.code, message, recoverable: base.recoverable });
      return;
    }
    const engine = this.registry.create(decision.engine);
    this.engine = engine;
    const guard = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => { if (token === this.token) fn(...a); };
    await engine.attach(this.video, source, options, {
      onLevels: guard((l: QualityLevel[]) => listener.onLevels(l)),
      onLevelChange: guard((id: number) => listener.onLevelChange(id)),
      onError: guard((e: PlayerError) => listener.onError(e)),
      onReconnecting: guard((on: boolean) => listener.onReconnecting?.(on)),
    });
  }

  unload(): void {
    this.token++;
    this.engine?.destroy();
    this.engine = null;
  }
}
