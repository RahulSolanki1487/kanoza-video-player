import { encodeCursor } from '../src/cursor.js';
import { FolderLister, InvalidCursorError } from '../src/folder-lister.js';
import { FolderScanner } from '../src/folder-index/folder-scanner.js';
import { IndexedFolderLister } from '../src/folder-index/indexed-folder-lister.js';
import { SqliteFolderIndex } from '../src/folder-index/sqlite-folder-index.js';
import { FakeStorage } from './fake-storage.js';

const keys = Array.from({ length: 95 }, (_, i) => `f/${String(i + 1).padStart(3, '0')}.mp4`);

function setup() {
  const storage = new FakeStorage([...keys, 'f/readme.txt']);
  const index = new SqliteFolderIndex(':memory:');
  const scanner = new FolderScanner(storage, index);
  return { storage, index, scanner, lister: new IndexedFolderLister(index, scanner, new FolderLister(storage)) };
}
const names = (p: { entries: { key: string }[] }) => p.entries.map((e) => e.key);

describe('IndexedFolderLister', () => {
  it('before the folder is scanned: serves by storage cursor with no total, and starts a scan', async () => {
    const { lister, scanner } = setup();
    const ensure = vi.spyOn(scanner, 'ensure');
    const page = await lister.list({ prefix: 'f/', pageSize: 10, page: 1 });
    expect(page.entries).toHaveLength(10);
    expect(page.totalCount).toBeUndefined();
    expect(page.nextCursor).not.toBeNull();
    expect(ensure).toHaveBeenCalledWith('f/');
  });

  it('after the scan: has a total and jumps to any page by number', async () => {
    const { lister, scanner } = setup();
    await scanner.rebuild('f/');
    const p1 = await lister.list({ prefix: 'f/', pageSize: 10, page: 1 });
    expect(p1.totalCount).toBe(95);
    const p7 = await lister.list({ prefix: 'f/', pageSize: 10, page: 7 });
    expect(names(p7)[0]).toBe('f/061.mp4');
    const p10 = await lister.list({ prefix: 'f/', pageSize: 10, page: 10 });
    expect(p10.entries).toHaveLength(5);
    expect(p10.nextCursor).toBeNull();
    expect((await lister.list({ prefix: 'f/', pageSize: 10, page: 11 })).entries).toEqual([]);
  });

  it('search narrows the total and the pages', async () => {
    const { lister, scanner } = setup();
    await scanner.rebuild('f/');
    const hit = await lister.list({ prefix: 'f/', pageSize: 10, page: 1, search: '05' });
    expect(hit.totalCount).toBe(11); // 005 and 050-059
    expect(names(hit).every((k) => k.includes('05'))).toBe(true);
  });

  it('an index cursor continues exactly where the page ended, whatever page says', async () => {
    const { lister, scanner } = setup();
    await scanner.rebuild('f/');
    const p1 = await lister.list({ prefix: 'f/', pageSize: 10, page: 1 });
    const next = await lister.list({ prefix: 'f/', pageSize: 10, page: 1, cursor: p1.nextCursor! });
    expect(names(next)[0]).toBe('f/011.mp4');
  });

  it('a cursor from storage paging is ignored once the index serves: the page number decides', async () => {
    const { lister, scanner, storage } = setup();
    const early = await lister.list({ prefix: 'f/', pageSize: 10, page: 1 }); // storage cursor
    await scanner.rebuild('f/');
    const page = await lister.list({ prefix: 'f/', pageSize: 10, page: 3, cursor: early.nextCursor! });
    expect(names(page)[0]).toBe('f/021.mp4');
    expect(storage.keys).toContain('f/readme.txt');
  });

  it('rejects a cursor it cannot read, and an index cursor when there is no index for the folder', async () => {
    const { lister, scanner } = setup();
    await expect(lister.list({ prefix: 'f/', pageSize: 10, cursor: 'garbage' })).rejects.toBeInstanceOf(InvalidCursorError);
    await scanner.rebuild('f/');
    const p1 = await lister.list({ prefix: 'f/', pageSize: 10, page: 1 });
    await expect(lister.list({ prefix: 'other/', pageSize: 10, cursor: p1.nextCursor! })).rejects.toBeInstanceOf(InvalidCursorError);
    void encodeCursor; // storage cursors remain valid for the fallback path
  });

  it('a failing scan never breaks listing: the fallback keeps serving', async () => {
    const storage = new FakeStorage(keys);
    const index = new SqliteFolderIndex(':memory:');
    const failing = new FolderScanner({ list: async () => { throw new Error('boom'); }, exists: async () => false }, index);
    const lister = new IndexedFolderLister(index, failing, new FolderLister(storage));
    const page = await lister.list({ prefix: 'f/', pageSize: 10, page: 1 });
    expect(page.entries).toHaveLength(10);
  });
});
