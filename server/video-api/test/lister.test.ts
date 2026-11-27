import { decodeCursor, encodeCursor } from '../src/cursor.js';
import { FolderLister, InvalidCursorError } from '../src/folder-lister.js';
import { baseName, hlsMasterFor, isPlayable, isVideoFile, posterFor, titleOf } from '../src/video-files.js';
import { FakeStorage } from './fake-storage.js';

const videos = (n: number) => Array.from({ length: n }, (_, i) => `demo/v${String(i + 1).padStart(2, '0')}.mp4`);

describe('video-files', () => {
  it('classifies files', () => {
    expect(isVideoFile('a/b.MP4')).toBe(true);
    expect(isVideoFile('a/b.jpg')).toBe(false);
    expect(isVideoFile('a/b.avi')).toBe(true);
    expect(isPlayable('a/b.avi')).toBe(false);
    expect(isPlayable('a/b.webm')).toBe(true);
  });
  it('derives names and companions', () => {
    expect(titleOf('p/intro.mp4')).toBe('intro');
    expect(baseName('p/intro.mp4')).toBe('intro.mp4');
    expect(hlsMasterFor('p/intro.mp4')).toBe('p/intro/master.m3u8');
    expect(posterFor('p/intro.mp4')).toBe('p/intro.jpg');
  });
});

describe('cursor', () => {
  it('round-trips', () => expect(decodeCursor(encodeCursor({ token: 'abc', offset: 3 }))).toEqual({ token: 'abc', offset: 3 }));
  it('round-trips without a token', () => expect(decodeCursor(encodeCursor({ offset: 0 }))).toEqual({ token: undefined, offset: 0 }));
  it('rejects junk', () => {
    expect(decodeCursor('not-a-cursor')).toBeNull();
    expect(decodeCursor(Buffer.from('{"o":-1}').toString('base64url'))).toBeNull();
  });
});

describe('FolderLister', () => {
  it('returns a full page of 10 and a cursor', async () => {
    const lister = new FolderLister(new FakeStorage(videos(24)));
    const page = await lister.list({ prefix: 'demo/', pageSize: 10 });
    expect(page.entries).toHaveLength(10);
    expect(page.nextCursor).not.toBeNull();
  });

  it('walks 24 videos as 10 + 10 + 4 with no gaps or repeats', async () => {
    const lister = new FolderLister(new FakeStorage(videos(24)));
    const seen: string[] = [];
    let cursor: string | undefined;
    const sizes: number[] = [];
    do {
      const page = await lister.list({ prefix: 'demo/', pageSize: 10, cursor });
      sizes.push(page.entries.length);
      seen.push(...page.entries.map((e) => e.key));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(sizes).toEqual([10, 10, 4]);
    expect(seen).toEqual(videos(24));
  });

  it('keeps fetching past non-video files to fill a page', async () => {
    const keys = [...videos(12), ...Array.from({ length: 30 }, (_, i) => `demo/a${i}.txt`)];
    const lister = new FolderLister(new FakeStorage(keys));
    const first = await lister.list({ prefix: 'demo/', pageSize: 10 });
    expect(first.entries).toHaveLength(10);
    const second = await lister.list({ prefix: 'demo/', pageSize: 10, cursor: first.nextCursor! });
    expect(second.entries).toHaveLength(2);
    expect(second.nextCursor).toBeNull();
  });

  it('does not lose entries when a raw page overshoots', async () => {
    // mixed files so page boundaries fall mid-raw-page
    const keys = Array.from({ length: 40 }, (_, i) => (i % 3 === 0 ? `demo/f${String(i).padStart(2, '0')}.txt` : `demo/f${String(i).padStart(2, '0')}.mp4`));
    const expected = keys.filter((k) => k.endsWith('.mp4')).sort();
    const lister = new FolderLister(new FakeStorage(keys));
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await lister.list({ prefix: 'demo/', pageSize: 7, cursor });
      seen.push(...page.entries.map((e) => e.key));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toEqual(expected);
  });

  it('returns an empty page for an empty or missing folder', async () => {
    const page = await new FolderLister(new FakeStorage(videos(3))).list({ prefix: 'nope/', pageSize: 10 });
    expect(page).toEqual({ entries: [], nextCursor: null });
  });

  it('ignores sub-folders (only direct files)', async () => {
    const lister = new FolderLister(new FakeStorage(['demo/a.mp4', 'demo/sub/b.mp4']));
    expect((await lister.list({ prefix: 'demo/', pageSize: 10 })).entries.map((e) => e.key)).toEqual(['demo/a.mp4']);
  });

  it('filters by search text', async () => {
    const lister = new FolderLister(new FakeStorage(['demo/billing.mp4', 'demo/intro.mp4', 'demo/Billing-2.mp4']));
    const page = await lister.list({ prefix: 'demo/', pageSize: 10, search: 'BILLING' });
    expect(page.entries.map((e) => e.key)).toEqual(['demo/Billing-2.mp4', 'demo/billing.mp4']);
  });

  it('rejects a bad cursor', async () => {
    await expect(new FolderLister(new FakeStorage([])).list({ prefix: '', pageSize: 10, cursor: 'zzz' })).rejects.toBeInstanceOf(InvalidCursorError);
  });
});
