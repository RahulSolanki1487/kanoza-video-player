import type { StorageEntry, StorageLister } from '../types.js';
import { isVideoFile } from '../video-files.js';
import type { FolderIndexWriter } from './folder-index.js';

/** Starts and runs full scans of a folder. */
export interface FolderScanning {
  /** Starts a scan in the background unless one is running or one failed a moment ago. Never throws. */
  ensure(prefix: string): void;
  /** Scans now and resolves with the number of video files indexed. */
  rebuild(prefix: string): Promise<number>;
}

const RAW_PAGE_SIZE = 1000;
const RETRY_AFTER_MS = 60_000;

/** Lists a whole folder from storage and writes its video files into the index. One scan per folder at a time. */
export class FolderScanner implements FolderScanning {
  private readonly running = new Map<string, Promise<number>>();
  private readonly failedAt = new Map<string, number>();

  constructor(
    private readonly storage: StorageLister,
    private readonly writer: FolderIndexWriter,
    private readonly now: () => number = Date.now,
    private readonly onError: (prefix: string, error: unknown) => void = () => undefined,
  ) {}

  ensure(prefix: string): void {
    const failed = this.failedAt.get(prefix);
    if (this.running.has(prefix) || (failed !== undefined && this.now() - failed < RETRY_AFTER_MS)) return;
    this.rebuild(prefix).catch((error: unknown) => this.onError(prefix, error));
  }

  rebuild(prefix: string): Promise<number> {
    const existing = this.running.get(prefix);
    if (existing) return existing;
    const scan = this.scan(prefix)
      .then((n) => { this.failedAt.delete(prefix); return n; })
      .catch((error: unknown) => { this.failedAt.set(prefix, this.now()); throw error; })
      .finally(() => { this.running.delete(prefix); });
    this.running.set(prefix, scan);
    return scan;
  }

  private async scan(prefix: string): Promise<number> {
    const entries: StorageEntry[] = [];
    let token: string | undefined;
    do {
      const page = await this.storage.list(prefix, token, RAW_PAGE_SIZE);
      for (const e of page.entries) if (isVideoFile(e.key)) entries.push(e);
      token = page.nextToken;
    } while (token);
    await this.writer.replaceFolder(prefix, entries);
    return entries.length;
  }
}
