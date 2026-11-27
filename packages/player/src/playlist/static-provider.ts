import type { PlaylistItem, PlaylistPage, PlaylistProvider, PlaylistQuery } from '../types.js';

/** Serves a playlist from an in-memory array: searching and paging happen locally. */
export class StaticProvider implements PlaylistProvider {
  constructor(private readonly items: readonly PlaylistItem[]) {}

  async list({ page, pageSize, search }: PlaylistQuery): Promise<PlaylistPage> {
    const needle = search?.trim().toLowerCase();
    const matching = needle
      ? this.items.filter((i) => (i.title ?? i.id).toLowerCase().includes(needle))
      : this.items;
    const size = Math.max(1, Math.floor(pageSize));
    const pages = Math.max(1, Math.ceil(matching.length / size));
    const current = Math.min(Math.max(1, Math.floor(page)), pages);
    const start = (current - 1) * size;
    return {
      items: matching.slice(start, start + size),
      page: current,
      pageSize: size,
      totalCount: matching.length,
    };
  }
}
