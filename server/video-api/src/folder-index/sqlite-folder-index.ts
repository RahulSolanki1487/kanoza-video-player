import { DatabaseSync } from 'node:sqlite';
import type { StorageEntry } from '../types.js';
import { baseName } from '../video-files.js';
import { folderOf, type FolderIndexReader, type FolderIndexWriter, type IndexPage, type IndexQuery } from './folder-index.js';

type Row = { key: string; size: number | null };

/**
 * Folder index in a SQLite file (Node's built-in `node:sqlite`, so no native add-on to install).
 * One process owns the file; run several API instances against a shared index by implementing
 * `FolderIndexReader` and `FolderIndexWriter` on Redis or a database server instead.
 */
export class SqliteFolderIndex implements FolderIndexReader, FolderIndexWriter {
  private readonly db: DatabaseSync;

  /** `path` is a file path, or `:memory:` for a throwaway index. */
  constructor(path: string, private readonly now: () => number = Date.now) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS files (
        prefix  TEXT NOT NULL,
        key     TEXT NOT NULL,
        name_lc TEXT NOT NULL,
        size    INTEGER,
        PRIMARY KEY (prefix, key)
      ) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS folders (prefix TEXT PRIMARY KEY, scanned_at INTEGER NOT NULL) WITHOUT ROWID;
    `);
  }

  async page(prefix: string, { offset, limit, search }: IndexQuery): Promise<IndexPage | null> {
    if (!this.db.prepare('SELECT 1 FROM folders WHERE prefix = ?').get(prefix)) return null;
    const needle = search?.trim().toLowerCase() ?? '';
    // instr() keeps the search a plain substring match: no LIKE wildcards to escape.
    const where = 'prefix = ? AND instr(name_lc, ?) > 0';
    const total = (this.db.prepare(`SELECT COUNT(*) AS n FROM files WHERE ${where}`).get(prefix, needle) as { n: number }).n;
    const rows = this.db.prepare(`SELECT key, size FROM files WHERE ${where} ORDER BY key LIMIT ? OFFSET ?`)
      .all(prefix, needle, limit, offset) as Row[];
    return { entries: rows.map(toEntry), total };
  }

  async replaceFolder(prefix: string, entries: StorageEntry[]): Promise<void> {
    this.transaction(() => {
      this.db.prepare('DELETE FROM files WHERE prefix = ?').run(prefix);
      const insert = this.db.prepare('INSERT OR REPLACE INTO files (prefix, key, name_lc, size) VALUES (?, ?, ?, ?)');
      for (const e of entries) insert.run(prefix, e.key, baseName(e.key).toLowerCase(), e.size ?? null);
      this.db.prepare('INSERT OR REPLACE INTO folders (prefix, scanned_at) VALUES (?, ?)').run(prefix, this.now());
    });
  }

  async upsert(entry: StorageEntry): Promise<void> {
    this.db.prepare('INSERT OR REPLACE INTO files (prefix, key, name_lc, size) VALUES (?, ?, ?, ?)')
      .run(folderOf(entry.key), entry.key, baseName(entry.key).toLowerCase(), entry.size ?? null);
  }

  async remove(key: string): Promise<void> {
    this.db.prepare('DELETE FROM files WHERE prefix = ? AND key = ?').run(folderOf(key), key);
  }

  close(): void {
    this.db.close();
  }

  private transaction(work: () => void): void {
    this.db.exec('BEGIN');
    try {
      work();
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
}

const toEntry = (row: Row): StorageEntry => (row.size === null ? { key: row.key } : { key: row.key, size: row.size });
