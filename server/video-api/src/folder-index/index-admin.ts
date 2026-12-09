import { isVideoFile } from '../video-files.js';
import type { EventParsers } from './events.js';
import type { FolderIndexWriter } from './folder-index.js';
import type { FolderScanning } from './folder-scanner.js';

export type EventOutcome =
  | { kind: 'handshake'; reply: unknown }
  | { kind: 'applied'; applied: number; ignored: number }
  | { kind: 'unrecognised' };

/** What the HTTP layer needs to keep the index up to date. */
export interface IndexAdmin {
  /** Applies a storage notification from any supported cloud. */
  handleEvent(body: unknown): Promise<EventOutcome>;
  /** Rescans a folder from storage and resolves with the number of video files. */
  rebuild(prefix: string): Promise<number>;
}

export class StorageIndexAdmin implements IndexAdmin {
  constructor(
    private readonly parsers: EventParsers,
    private readonly writer: FolderIndexWriter,
    private readonly scanner: FolderScanning,
  ) {}

  async handleEvent(body: unknown): Promise<EventOutcome> {
    const reply = this.parsers.handshake(body);
    if (reply) return { kind: 'handshake', reply };
    const events = this.parsers.parse(body);
    if (!events) return { kind: 'unrecognised' };
    let applied = 0;
    for (const e of events) {
      if (!isVideoFile(e.key)) continue; // posters, manifests and segments are not list entries
      if (e.type === 'created') await this.writer.upsert({ key: e.key, ...(e.size === undefined ? {} : { size: e.size }) });
      else await this.writer.remove(e.key);
      applied++;
    }
    return { kind: 'applied', applied, ignored: events.length - applied };
  }

  rebuild(prefix: string): Promise<number> {
    return this.scanner.rebuild(prefix);
  }
}
