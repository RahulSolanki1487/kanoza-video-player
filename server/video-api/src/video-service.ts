import type { FolderListing } from './folder-lister.js';
import type { StorageLister, UrlResolver, VideoItem, VideoPage } from './types.js';
import {
  extensionOf, hlsMasterFor, isImageFile, isPlayable, itemType, posterFor, titleOf,
} from './video-files.js';

export interface ListVideosQuery {
  folder: string;
  page: number;
  pageSize: number;
  cursor?: string;
  q?: string;
}

/** Turns storage entries into playlist items: prefers an HLS rendition, finds posters, resolves URLs. */
export class VideoService {
  constructor(
    private readonly folders: FolderListing,
    private readonly storage: StorageLister,
    private readonly urls: UrlResolver,
  ) {}

  async list(query: ListVideosQuery): Promise<VideoPage> {
    const { entries, nextCursor, totalCount } = await this.folders.list({
      prefix: query.folder, pageSize: query.pageSize, page: query.page, cursor: query.cursor, search: query.q,
    });
    const items = await Promise.all(entries.map((e) => this.toItem(e.key)));
    return { items, page: query.page, pageSize: query.pageSize, nextCursor, ...(totalCount === undefined ? {} : { totalCount }) };
  }

  /** One item by key, with a freshly resolved URL (used to refresh expiring signed links). */
  toItem(key: string): Promise<VideoItem> {
    return this.buildItem(key);
  }

  private async buildItem(key: string): Promise<VideoItem> {
    const playable = isPlayable(key);
    const master = playable && itemType(key) === 'progressive' ? hlsMasterFor(key) : null;
    const [hasHls, posterKey] = await Promise.all([
      master ? this.storage.exists(master) : Promise.resolve(false),
      this.findPoster(key),
    ]);
    const mediaKey = hasHls && master ? master : key;
    const [media, poster] = await Promise.all([
      this.urls.resolve(mediaKey),
      posterKey ? this.urls.resolve(posterKey) : Promise.resolve(null),
    ]);
    const expiries = [media.expiresAt, poster?.expiresAt ?? null].filter((e): e is number => e !== null);
    return {
      id: key,
      title: titleOf(key),
      src: media.url,
      type: hasHls ? 'hls' : itemType(key),
      format: hasHls ? 'HLS' : extensionOf(key).toUpperCase(),
      playable,
      ...(poster ? { poster: poster.url } : {}),
      expiresAt: expiries.length ? Math.min(...expiries) : null,
    };
  }

  private async findPoster(key: string): Promise<string | null> {
    const jpg = posterFor(key);
    return (await this.storage.exists(jpg)) && isImageFile(jpg) ? jpg : null;
  }
}
