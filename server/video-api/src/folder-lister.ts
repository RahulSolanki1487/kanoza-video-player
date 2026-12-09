import { decodeCursor, encodeCursor, type CursorState } from './cursor.js';
import type { StorageEntry, StorageLister } from './types.js';
import { baseName, isVideoFile, titleOf } from './video-files.js';

export interface FolderQuery {
  prefix: string;
  pageSize: number;
  /** 1-based page number. Only a counted (indexed) listing can jump to it; cursor paging ignores it. */
  page?: number;
  cursor?: string;
  search?: string;
}

export interface FolderPage {
  entries: StorageEntry[];
  nextCursor: string | null;
  /** Number of matching files in the whole folder. Set only when the listing is counted (indexed). */
  totalCount?: number;
}

/** Lists one page of a folder's video files. */
export interface FolderListing {
  list(query: FolderQuery): Promise<FolderPage>;
}

export class InvalidCursorError extends Error {}

/** Safety valve: stop scanning after this many raw storage pages with no full result page. */
const MAX_RAW_PAGES = 20;

/**
 * Storage APIs can't filter by extension, so this keeps fetching raw pages until it has `pageSize`
 * video files or the listing ends. Resume points are encoded as opaque cursors.
 */
export class FolderLister implements FolderListing {
  constructor(private readonly storage: StorageLister) {}

  async list({ prefix, pageSize, cursor, search }: FolderQuery): Promise<FolderPage> {
    let state: CursorState = { offset: 0 };
    if (cursor) {
      const decoded = decodeCursor(cursor);
      if (!decoded) throw new InvalidCursorError('Invalid cursor');
      state = decoded;
    }
    const needle = search?.trim().toLowerCase();
    const matches = (e: StorageEntry) =>
      isVideoFile(e.key) && (!needle || titleOf(e.key).toLowerCase().includes(needle) || baseName(e.key).toLowerCase().includes(needle));

    const out: StorageEntry[] = [];
    let token = state.token;
    let skip = state.offset;
    for (let scanned = 0; scanned < MAX_RAW_PAGES; scanned++) {
      const raw = await this.storage.list(prefix, token, pageSize);
      for (let i = skip; i < raw.entries.length; i++) {
        const entry = raw.entries[i]!;
        if (!matches(entry)) continue;
        out.push(entry);
        if (out.length === pageSize) {
          const more = i + 1 < raw.entries.length;
          if (more) return { entries: out, nextCursor: encodeCursor({ token, offset: i + 1 }) };
          return { entries: out, nextCursor: raw.nextToken ? encodeCursor({ token: raw.nextToken, offset: 0 }) : null };
        }
      }
      if (!raw.nextToken) return { entries: out, nextCursor: null };
      token = raw.nextToken;
      skip = 0;
    }
    // Too many non-video pages in a row: hand back what we have and let the client continue.
    return { entries: out, nextCursor: token ? encodeCursor({ token, offset: 0 }) : null };
  }
}
