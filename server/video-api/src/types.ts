/** One object in a storage listing (a file, never a folder). */
export interface StorageEntry {
  /** Full key, e.g. `projects/demo/intro.mp4`. */
  key: string;
  size?: number;
}

export interface StoragePage {
  entries: StorageEntry[];
  /** Opaque token for the next page, or undefined at the end of the listing. */
  nextToken?: string;
}

export interface SignedUrl {
  url: string;
  /** Epoch ms when the link stops working. */
  expiresAt: number;
}

/**
 * Lists one folder of a bucket/container. Contract for every implementation (and fake):
 * - `list` returns files directly inside `prefix` (no sub-folders, no recursion), in key order;
 * - it returns at most `max` entries and resolves with an empty page for an empty or missing prefix;
 * - `nextToken` is only set when more entries exist, and feeding it back continues the same listing.
 */
export interface StorageLister {
  list(prefix: string, token: string | undefined, max: number): Promise<StoragePage>;
  exists(key: string): Promise<boolean>;
}

/** Turns a key into a URL a browser can fetch. */
export interface UrlResolver {
  resolve(key: string): Promise<{ url: string; expiresAt: number | null }>;
}

export interface SignedUrlIssuer {
  sign(key: string, ttlSeconds: number): Promise<SignedUrl>;
}

export interface PublicUrlSource {
  publicUrl(key: string): string;
}

/** Everything a cloud provides; each adapter implements all three narrow roles. */
export type StorageAdapter = StorageLister & SignedUrlIssuer & PublicUrlSource;

export type AccessMode = 'public' | 'signed';

export interface VideoItem {
  id: string;
  title: string;
  src: string;
  type: 'hls' | 'dash' | 'progressive';
  format: string;
  playable: boolean;
  poster?: string;
  durationSec?: number;
  expiresAt: number | null;
}

export interface VideoPage {
  items: VideoItem[];
  page: number;
  pageSize: number;
  nextCursor: string | null;
  totalCount?: number;
}
