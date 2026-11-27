import type { StorageAdapter, StorageEntry, StoragePage } from '../src/types.js';

/** In-memory storage honouring the StorageLister contract: files directly under a prefix, key order, token paging. */
export class FakeStorage implements StorageAdapter {
  readonly keys: string[];
  listCalls = 0;
  constructor(keys: string[], private readonly now = () => 1_000_000) {
    this.keys = [...keys].sort();
  }

  async list(prefix: string, token: string | undefined, max: number): Promise<StoragePage> {
    this.listCalls++;
    const direct = this.keys.filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'));
    const start = token ? Number(token) : 0;
    const slice = direct.slice(start, start + max);
    const entries: StorageEntry[] = slice.map((key) => ({ key }));
    return { entries, nextToken: start + max < direct.length ? String(start + max) : undefined };
  }
  async exists(key: string) { return this.keys.includes(key); }
  publicUrl(key: string) { return `https://cdn.test/${key}`; }
  async sign(key: string, ttlSeconds: number) {
    const expiresAt = this.now() + ttlSeconds * 1000;
    return { url: `https://cdn.test/${key}?sig=abc&exp=${expiresAt}`, expiresAt };
  }
}
