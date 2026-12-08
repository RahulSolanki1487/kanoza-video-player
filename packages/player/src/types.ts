import type { EngineStats } from './core/stats.js';

export type { EngineStats, PlaybackStats } from './core/stats.js';

/** Kinds of media source the player understands. */
export type SourceType = 'hls' | 'dash' | 'progressive' | 'rtmp';

/** A single playable video. */
export interface VideoSource {
  src: string;
  /** Explicit type; skips URL detection. */
  type?: SourceType;
  title?: string;
  poster?: string;
  durationSec?: number;
  /** `false` when the backend knows browsers can't play this file. */
  playable?: boolean;
  /** Whether the stream is live (HLS/DASH). Detected from the manifest when omitted. */
  live?: boolean;
  /** Epoch ms when a signed URL expires. */
  expiresAt?: number | null;
  /** WebVTT caption files to offer in the CC menu. */
  tracks?: TextTrackSource[];
}

export interface TextTrackSource {
  src: string;
  label: string;
  /** BCP 47 language code, e.g. `en`. */
  lang: string;
  default?: boolean;
}

/** An entry in the playlist panel. */
export interface PlaylistItem extends VideoSource {
  id: string;
  /** Short file-type label such as "MP4". Derived from the URL when omitted. */
  format?: string;
  /** Live-list badge: LIVE, Reconnecting or Ended. */
  status?: 'live' | 'reconnecting' | 'ended';
  /** Line shown under the title for a status, e.g. "Signal dropped 0:20 ago". */
  statusNote?: string;
}

export interface PlaylistPage {
  items: PlaylistItem[];
  page: number;
  pageSize: number;
  /** Total number of matching items, when known. */
  totalCount?: number;
  /** More pages exist after this one. Used for Prev/Next when `totalCount` is unknown. */
  hasMore?: boolean;
}

export interface PlaylistQuery {
  page: number;
  pageSize: number;
  search?: string;
}

/** Supplies pages of playlist items. Implementations must resolve with at most `pageSize` items. */
export interface PlaylistProvider {
  list(query: PlaylistQuery): Promise<PlaylistPage>;
  /** Optional: returns the item with a fresh signed URL. */
  refresh?(item: PlaylistItem): Promise<PlaylistItem>;
}

export interface QualityLevel {
  id: number;
  /** Frame height in pixels, 0 when unknown. */
  height: number;
  bitrate: number;
  label: string;
}

export interface AbrOptions {
  capToPlayerSize?: boolean;
  /** Never pick a level taller than this. */
  maxHeight?: number;
}

export interface EngineOptions {
  abr: AbrOptions;
  /** Cap quality because the user enabled data saver. */
  dataSaver: boolean;
  withCredentials?: boolean;
  requestHeaders?: (url: string) => Record<string, string>;
  latencyMode?: 'standard' | 'low';
}

export interface EngineEvents {
  onLevels(levels: QualityLevel[]): void;
  onLevelChange(levelId: number): void;
  onError(error: PlayerError): void;
  /** A live stream lost its connection and is retrying (`true`), or recovered (`false`). */
  onReconnecting?(reconnecting: boolean): void;
}

export type PlayerErrorCode =
  | 'RTMP_NOT_SUPPORTED'
  | 'NEEDS_CONVERSION'
  | 'UNSUPPORTED_FORMAT'
  | 'NETWORK_ERROR'
  | 'MEDIA_ERROR'
  | 'ENGINE_LOAD_FAILED'
  | 'STREAM_ENDED';

export interface PlayerError {
  code: PlayerErrorCode;
  message: string;
  /** Whether "Try again" can help. */
  recoverable: boolean;
}

/** Every playback engine implements this contract; the core never touches library APIs directly. */
export interface PlaybackEngine {
  readonly name: string;
  attach(video: HTMLVideoElement, source: VideoSource, options: EngineOptions, events: EngineEvents): Promise<void>;
  getLevels(): QualityLevel[];
  getCurrentLevel(): number;
  isAutoLevel(): boolean;
  setLevel(id: number | 'auto'): void;
  seekToLiveEdge(): void;
  isLive(): boolean;
  /** Optional: network numbers for the `kanoza-stats` event. Engines that cannot tell leave this out. */
  getStats?(): EngineStats;
  destroy(): void;
}

export type ThemeMode = 'light' | 'dark' | 'auto';
