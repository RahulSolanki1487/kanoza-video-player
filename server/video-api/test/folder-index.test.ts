import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SqliteFolderIndex } from '../src/folder-index/sqlite-folder-index.js';
import { FolderScanner } from '../src/folder-index/folder-scanner.js';
import { FakeStorage } from './fake-storage.js';

const keys = (folder: string, n: number, ext = 'mp4') => Array.from({ length: n }, (_, i) => `${folder}${String(i + 1).padStart(3, '0')}.${ext}`);
const entries = (list: string[]) => list.map((key) => ({ key }));

describe('SqliteFolderIndex', () => {
  it('is null for a folder that has never been scanned', async () => {
    const index = new SqliteFolderIndex(':memory:');
    expect(await index.page('a/', { offset: 0, limit: 10 })).toBeNull();
  });

  it('pages in key order with a total, and an empty scanned folder is not null', async () => {
    const index = new SqliteFolderIndex(':memory:');
    await index.replaceFolder('a/', entries(keys('a/', 25).reverse()));
    const p2 = await index.page('a/', { offset: 10, limit: 10 });
    expect(p2!.total).toBe(25);
    expect(p2!.entries.map((e) => e.key)).toEqual(keys('a/', 20).slice(10));
    expect((await index.page('a/', { offset: 20, limit: 10 }))!.entries).toHaveLength(5);
    expect((await index.page('a/', { offset: 100, limit: 10 }))!.entries).toEqual([]);
    await index.replaceFolder('empty/', []);
    expect(await index.page('empty/', { offset: 0, limit: 10 })).toEqual({ entries: [], total: 0 });
  });

  it('search is a case-insensitive substring match on the file name, and total counts the matches', async () => {
    const index = new SqliteFolderIndex(':memory:');
    await index.replaceFolder('a/', entries(['a/Intro.mp4', 'a/intro-2.mp4', 'a/outro.mp4', 'a/100%_done.mp4']));
    expect((await index.page('a/', { offset: 0, limit: 10, search: 'INTRO' }))!.entries.map((e) => e.key)).toEqual(['a/Intro.mp4', 'a/intro-2.mp4']);
    expect((await index.page('a/', { offset: 0, limit: 1, search: 'intro' }))!.total).toBe(2);
    expect((await index.page('a/', { offset: 0, limit: 10, search: '%' }))!.entries.map((e) => e.key)).toEqual(['a/100%_done.mp4']); // % is not a wildcard
  });

  it('keeps folders apart, and replaceFolder drops files that are gone', async () => {
    const index = new SqliteFolderIndex(':memory:');
    await index.replaceFolder('a/', entries(['a/1.mp4', 'a/2.mp4']));
    await index.replaceFolder('b/', entries(['b/1.mp4']));
    await index.replaceFolder('a/', entries(['a/2.mp4', 'a/3.mp4']));
    expect((await index.page('a/', { offset: 0, limit: 10 }))!.entries.map((e) => e.key)).toEqual(['a/2.mp4', 'a/3.mp4']);
    expect((await index.page('b/', { offset: 0, limit: 10 }))!.total).toBe(1);
  });

  it('upsert and remove are idempotent and keep size', async () => {
    const index = new SqliteFolderIndex(':memory:');
    await index.replaceFolder('a/', []);
    await index.upsert({ key: 'a/new.mp4', size: 42 });
    await index.upsert({ key: 'a/new.mp4', size: 42 });
    expect(await index.page('a/', { offset: 0, limit: 10 })).toEqual({ entries: [{ key: 'a/new.mp4', size: 42 }], total: 1 });
    await index.remove('a/new.mp4');
    await index.remove('a/new.mp4');
    expect((await index.page('a/', { offset: 0, limit: 10 }))!.total).toBe(0);
  });

  it('an event for a folder that was never scanned does not make it look scanned', async () => {
    const index = new SqliteFolderIndex(':memory:');
    await index.upsert({ key: 'new/clip.mp4' });
    expect(await index.page('new/', { offset: 0, limit: 10 })).toBeNull();
  });

  it('survives a restart when backed by a file', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'kanoza-index-'));
    try {
      const file = join(dir, 'index.db');
      const first = new SqliteFolderIndex(file);
      await first.replaceFolder('a/', entries(keys('a/', 12)));
      first.close();
      const second = new SqliteFolderIndex(file);
      expect((await second.page('a/', { offset: 10, limit: 10 }))!.total).toBe(12);
      second.close();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('FolderScanner', () => {
  it('lists every raw page, keeps only video files, and marks the folder scanned', async () => {
    const storage = new FakeStorage([...keys('big/', 2300), ...keys('big/', 40, 'jpg'), 'big/sub/deep.mp4', 'other/x.mp4']);
    const index = new SqliteFolderIndex(':memory:');
    const count = await new FolderScanner(storage, index).rebuild('big/');
    expect(count).toBe(2300);
    expect(storage.listCalls).toBe(Math.ceil((2300 + 40) / 1000)); // jpg files are listed but not kept
    expect((await index.page('big/', { offset: 2290, limit: 50 }))!.entries).toHaveLength(10);
  });

  it('ensure() starts one background scan at a time', async () => {
    const storage = new FakeStorage(keys('a/', 5));
    const index = new SqliteFolderIndex(':memory:');
    const scanner = new FolderScanner(storage, index);
    scanner.ensure('a/'); scanner.ensure('a/'); scanner.ensure('a/');
    await scanner.rebuild('a/'); // joins the running scan
    expect(storage.listCalls).toBe(1);
    expect((await index.page('a/', { offset: 0, limit: 10 }))!.total).toBe(5);
  });

  it('a failed scan is reported, does not throw from ensure(), and is not retried until the cooldown passes', async () => {
    let clock = 0;
    const failing = { list: vi.fn(async () => { throw new Error('storage down'); }), exists: async () => false };
    const errors: string[] = [];
    const scanner = new FolderScanner(failing, new SqliteFolderIndex(':memory:'), () => clock, (p) => errors.push(p));
    scanner.ensure('a/');
    await new Promise((r) => setTimeout(r, 0));
    expect(errors).toEqual(['a/']);
    scanner.ensure('a/'); // within the cooldown
    await new Promise((r) => setTimeout(r, 0));
    expect(failing.list).toHaveBeenCalledTimes(1);
    clock = 61_000;
    scanner.ensure('a/');
    await new Promise((r) => setTimeout(r, 0));
    expect(failing.list).toHaveBeenCalledTimes(2);
  });

  it('rebuild() rejects when storage fails, so an operator sees it', async () => {
    const failing = { list: async () => { throw new Error('storage down'); }, exists: async () => false };
    await expect(new FolderScanner(failing, new SqliteFolderIndex(':memory:')).rebuild('a/')).rejects.toThrow('storage down');
  });
});
