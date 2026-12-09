import type { PlaylistItem, PlaylistPage, PlaylistProvider, PlaylistQuery } from '../types.js';
import { formatLabel } from '../core/source.js';

export interface HttpProviderOptions {
  /** Backend endpoint, default `/api/videos`. */
  url?: string;
  folder: string;
  withCredentials?: boolean;
  headers?: () => Record<string, string>;
  /** Injected for tests. */
  fetch?: typeof fetch;
}

interface ApiPage {
  items: (Omit<PlaylistItem, 'format'> & { format?: string })[];
  page: number;
  pageSize: number;
  nextCursor: string | null;
  totalCount?: number;
}

/**
 * Reads pages from the backend contract (`GET /api/videos`). Without a folder index the backend pages
 * by cursor, so the cursor for each visited page is remembered; you can go back, or forward one page
 * at a time. When the backend has an index it also returns `totalCount`, and then any page can be
 * requested directly by number.
 */
export class HttpProvider implements PlaylistProvider {
  private cursors = new Map<number, string>();
  private cursorKey = '';
  /** Total from the last response, when the backend can count (it has a folder index). */
  private knownTotal: number | undefined;

  constructor(private readonly opts: HttpProviderOptions) {}

  async list({ page, pageSize, search }: PlaylistQuery): Promise<PlaylistPage> {
    const key = `${pageSize}|${search ?? ''}`;
    if (key !== this.cursorKey) { this.cursors.clear(); this.knownTotal = undefined; this.cursorKey = key; }
    let target = Math.max(1, Math.floor(page));
    if (this.knownTotal !== undefined) {
      // Counted listing: any page can be asked for by number.
      target = Math.min(target, Math.max(1, Math.ceil(this.knownTotal / pageSize)));
    } else {
      // Cursor listing: can only reach a page whose cursor we have seen.
      while (target > 1 && !this.cursors.has(target)) target--;
    }

    const params = new URLSearchParams({ folder: this.opts.folder, page: String(target), pageSize: String(pageSize) });
    const cursor = this.knownTotal === undefined ? this.cursors.get(target) : undefined;
    if (cursor) params.set('cursor', cursor);
    if (search) params.set('q', search);

    const data = await this.get<ApiPage>(`${this.base()}?${params}`);
    this.knownTotal = data.totalCount;
    if (data.nextCursor) this.cursors.set(target + 1, data.nextCursor);
    else this.cursors.delete(target + 1);
    return {
      items: data.items.map((i) => ({ ...i, format: i.format ?? formatLabel(i) })),
      page: target,
      pageSize: data.pageSize,
      totalCount: data.totalCount,
      hasMore: data.nextCursor !== null,
    };
  }

  /** A fresh link for one item, to renew an expiring signed URL. */
  async refresh(item: PlaylistItem): Promise<PlaylistItem> {
    const data = await this.get<PlaylistItem>(`${this.base()}/item?${new URLSearchParams({ id: item.id })}`);
    return { ...data, format: data.format ?? formatLabel(data) };
  }

  private base(): string { return (this.opts.url ?? '/api/videos').replace(/\/+$/, ''); }

  private async get<T>(url: string): Promise<T> {
    const f = this.opts.fetch ?? fetch;
    const res = await f(url, {
      credentials: this.opts.withCredentials ? 'include' : 'same-origin',
      headers: { Accept: 'application/json', ...this.opts.headers?.() },
    });
    if (!res.ok) throw new Error(`Playlist request failed (${res.status})`);
    return (await res.json()) as T;
  }
}
