const PLAYABLE = new Set(['mp4', 'm4v', 'webm', 'mov', 'ogv', 'm3u8', 'mpd']);
const NEEDS_CONVERSION = new Set(['avi', 'wmv', 'flv', 'mkv', '3gp', 'mpg', 'mpeg', 'ts']);

export function extensionOf(key: string): string {
  const name = key.slice(key.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

export function isVideoFile(key: string): boolean {
  const ext = extensionOf(key);
  return PLAYABLE.has(ext) || NEEDS_CONVERSION.has(ext);
}

/** False for containers browsers can't play (AVI, WMV, FLV, MKV...). */
export function isPlayable(key: string): boolean {
  return PLAYABLE.has(extensionOf(key));
}

export function baseName(key: string): string {
  return key.slice(key.lastIndexOf('/') + 1);
}

/** `projects/demo/intro.mp4` → `intro` */
export function titleOf(key: string): string {
  const name = baseName(key);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

export function itemType(key: string): 'hls' | 'dash' | 'progressive' {
  const ext = extensionOf(key);
  return ext === 'm3u8' ? 'hls' : ext === 'mpd' ? 'dash' : 'progressive';
}

/** Where an HLS rendition of a file lives by convention: `a/intro.mp4` → `a/intro/master.m3u8`. */
export function hlsMasterFor(key: string): string {
  const dot = key.lastIndexOf('.');
  return `${dot > key.lastIndexOf('/') ? key.slice(0, dot) : key}/master.m3u8`;
}

/** Poster by convention: `a/intro.mp4` → `a/intro.jpg`. */
export function posterFor(key: string): string {
  const dot = key.lastIndexOf('.');
  return `${dot > key.lastIndexOf('/') ? key.slice(0, dot) : key}.jpg`;
}

const POSTER_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);
export const isImageFile = (key: string): boolean => POSTER_EXTENSIONS.has(extensionOf(key));
