import type { StorageEntry } from '../types.js';

export interface IndexQuery {
  offset: number;
  limit: number;
  /** Case-insensitive match on the file name. */
  search?: string;
}

export interface IndexPage {
  entries: StorageEntry[];
  /** Number of files that match the search, across all pages. */
  total: number;
}

/**
 * Reads pages from an index of one folder's video files. Contract for every implementation:
 * - resolves `null` when the folder has never been fully scanned (the caller falls back to storage paging);
 * - otherwise returns files directly inside `prefix`, in key order, with `total` counting every match.
 */
export interface FolderIndexReader {
  page(prefix: string, query: IndexQuery): Promise<IndexPage | null>;
}

/** Changes the index. All three are idempotent: replaying an event leaves the same result. */
export interface FolderIndexWriter {
  /** Replaces everything under `prefix` with `entries` and marks the folder as fully scanned. */
  replaceFolder(prefix: string, entries: StorageEntry[]): Promise<void>;
  upsert(entry: StorageEntry): Promise<void>;
  remove(key: string): Promise<void>;
}

/** The folder a key sits directly in: `a/b/c.mp4` → `a/b/`. */
export function folderOf(key: string): string {
  return key.slice(0, key.lastIndexOf('/') + 1);
}
