import type { SourceType, VideoSource } from '../types.js';

export type EngineKind = 'native' | 'hls' | 'native-hls' | 'dash';

export type EngineDecision =
  | { ok: true; engine: EngineKind; type: SourceType }
  | { ok: false; reason: 'rtmp' | 'needs-conversion' | 'unsupported'; format?: string };

export interface Capabilities {
  /** MediaSource / ManagedMediaSource is available (hls.js can run). */
  mse: boolean;
  /** The browser plays HLS natively (Safari, iOS). */
  nativeHls: boolean;
  /** `canPlayType` probe for a MIME type. */
  canPlayType(mime: string): boolean;
  preferNativeHls?: boolean;
}

const CONVERT_EXTENSIONS = new Set(['avi', 'wmv', 'flv', 'mkv', '3gp']);

const MIME_BY_EXTENSION: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
  ogv: 'video/ogg',
  ogg: 'video/ogg',
};

/** File extension of the URL path, ignoring query string and hash (so signed URLs work). */
export function getExtension(src: string): string {
  const path = src.split('#')[0]?.split('?')[0] ?? '';
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export function detectSourceType(source: VideoSource): SourceType {
  if (source.type) return source.type;
  if (/^rtmps?:\/\//i.test(source.src)) return 'rtmp';
  const ext = getExtension(source.src);
  if (ext === 'm3u8') return 'hls';
  if (ext === 'mpd') return 'dash';
  return 'progressive';
}

/** Short label for the playlist, e.g. "MP4" or "HLS". */
export function formatLabel(source: VideoSource): string {
  const type = detectSourceType(source);
  if (type === 'hls') return 'HLS';
  if (type === 'dash') return 'DASH';
  if (type === 'rtmp') return 'RTMP';
  return getExtension(source.src).toUpperCase() || 'VIDEO';
}

/** Pure engine choice (first match wins), unit-tested without a browser. */
export function selectEngine(source: VideoSource, caps: Capabilities): EngineDecision {
  const type = detectSourceType(source);
  if (type === 'rtmp') return { ok: false, reason: 'rtmp' };

  const ext = getExtension(source.src);
  if (type === 'progressive' && (source.playable === false || CONVERT_EXTENSIONS.has(ext))) {
    return { ok: false, reason: 'needs-conversion', format: ext.toUpperCase() };
  }
  if (source.playable === false) return { ok: false, reason: 'needs-conversion', format: ext.toUpperCase() };

  if (type === 'hls') {
    if (caps.preferNativeHls && caps.nativeHls) return { ok: true, engine: 'native-hls', type };
    if (caps.mse) return { ok: true, engine: 'hls', type };
    if (caps.nativeHls) return { ok: true, engine: 'native-hls', type };
    return { ok: false, reason: 'unsupported', format: 'HLS' };
  }

  if (type === 'dash') {
    return caps.mse ? { ok: true, engine: 'dash', type } : { ok: false, reason: 'unsupported', format: 'DASH' };
  }

  const mime = MIME_BY_EXTENSION[ext];
  if (mime && !caps.canPlayType(mime)) return { ok: false, reason: 'unsupported', format: ext.toUpperCase() };
  return { ok: true, engine: 'native', type };
}

/** Reads capabilities from the live browser. */
export function detectCapabilities(video: HTMLVideoElement, preferNativeHls = false): Capabilities {
  const w = globalThis as unknown as { MediaSource?: unknown; ManagedMediaSource?: unknown };
  return {
    mse: Boolean(w.ManagedMediaSource || w.MediaSource),
    nativeHls: video.canPlayType('application/vnd.apple.mpegurl') !== '',
    canPlayType: (mime) => video.canPlayType(mime) !== '',
    preferNativeHls,
  };
}
