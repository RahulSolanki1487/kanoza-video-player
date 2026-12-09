import { decodeCursor, decodeIndexCursor, encodeIndexCursor } from '../cursor.js';
import { InvalidCursorError, type FolderListing, type FolderPage, type FolderQuery } from '../folder-lister.js';
import type { FolderIndexReader } from './folder-index.js';
import type { FolderScanning } from './folder-scanner.js';

/**
 * Serves a folder from the index when it has been scanned, which gives a total count and lets the
 * client jump to any page. A folder that has not been scanned yet is served by `fallback` (storage
 * paging by cursor) while a scan starts in the background, so the first visitors are never blocked.
 */
export class IndexedFolderLister implements FolderListing {
  constructor(
    private readonly index: FolderIndexReader,
    private readonly scanner: FolderScanning,
    private readonly fallback: FolderListing,
  ) {}

  async list(query: FolderQuery): Promise<FolderPage> {
    const fromIndexCursor = query.cursor ? decodeIndexCursor(query.cursor) : null;
    if (query.cursor && fromIndexCursor === null && !decodeCursor(query.cursor)) throw new InvalidCursorError('Invalid cursor');

    // An index cursor says exactly where to resume. A storage cursor means nothing here: the page number decides.
    const page = Math.max(1, query.page ?? 1);
    const offset = fromIndexCursor ?? (page - 1) * query.pageSize;
    const hit = await this.index.page(query.prefix, { offset, limit: query.pageSize, search: query.search });
    if (!hit) {
      if (fromIndexCursor !== null) throw new InvalidCursorError('Invalid cursor');
      this.scanner.ensure(query.prefix);
      return this.fallback.list(query);
    }
    const next = offset + hit.entries.length;
    return { entries: hit.entries, nextCursor: next < hit.total ? encodeIndexCursor(next) : null, totalCount: hit.total };
  }
}
