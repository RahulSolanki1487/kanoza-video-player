import '../src/define.js';
import type { KanozaPlayer } from '../src/kanoza-player.js';
import type { PlaylistItem } from '../src/types.js';

const items: PlaylistItem[] = Array.from({ length: 24 }, (_, i) => ({
  id: `v${i + 1}`, title: `Video ${i + 1}`, src: `https://x/v${i + 1}.mp4`, durationSec: 60 + i,
  ...(i === 6 ? { src: 'https://x/v7.avi', playable: false } : {}),
  ...(i === 7 ? { src: 'rtmp://h/live/cam' } : {}),
}));

async function mount(props: Partial<KanozaPlayer> = {}): Promise<KanozaPlayer> {
  const el = document.createElement('kanoza-player') as KanozaPlayer;
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
  return el;
}
afterEach(() => { document.body.innerHTML = ''; });

describe('<kanoza-player>', () => {
  it('renders in light DOM with no shadow root', async () => {
    const el = await mount({ items });
    expect(el.shadowRoot).toBeNull();
    expect(el.querySelector('video')).not.toBeNull();
  });

  it('shows 10 items, a count and numbered pages', async () => {
    const el = await mount({ items });
    expect(el.querySelectorAll('.kanoza-item')).toHaveLength(10);
    expect(el.textContent).toContain('24 videos');
    expect(el.textContent).toContain('1–10 of 24');
    expect(el.querySelectorAll('.pagination .page-item')).toHaveLength(5);
  });

  it('goes to page 3 and shows the remaining 4', async () => {
    const el = await mount({ items });
    await el.goToPage(3);
    await el.updateComplete;
    expect(el.querySelectorAll('.kanoza-item')).toHaveLength(4);
  });

  it('shows the Needs conversion badge', async () => {
    const el = await mount({ items });
    expect(el.querySelector('.badge')?.textContent).toBe('Needs conversion');
  });

  it('hide-thumbnails removes thumbs', async () => {
    const el = await mount({ items, hideThumbnails: true });
    expect(el.querySelector('.kanoza-thumb')).toBeNull();
    expect(el.querySelector('.kanoza-item .kanoza-dur')).not.toBeNull();
  });

  it('search filters the list', async () => {
    const el = await mount({ items });
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'Video 2';
    input.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    expect(el.querySelectorAll('.kanoza-item').length).toBe(6); // 2, 20-24
  });

  it('shows the RTMP message and fires kanoza-error', async () => {
    const el = await mount({ items });
    const errors: string[] = [];
    el.addEventListener('kanoza-error', (e) => errors.push((e as CustomEvent).detail.code));
    el.selectIndex(7);
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    expect(errors).toEqual(['RTMP_NOT_SUPPORTED']);
    expect(el.querySelector('.alert')?.textContent).toContain("RTMP streams aren't supported yet");
  });

  it('shows the unsupported-format message for AVI', async () => {
    const el = await mount({ items });
    el.selectIndex(6);
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    expect(el.querySelector('.alert-warning')?.textContent).toContain('Play next video');
  });

  it('shows the empty-folder state', async () => {
    const el = await mount({ items: [] });
    expect(el.textContent).toContain('No videos in this folder');
  });

  it('sets data-bs-theme from the theme property', async () => {
    const el = await mount({ items, theme: 'dark' });
    expect(el.getAttribute('data-bs-theme')).toBe('dark');
  });

  it('every icon-only button has an aria-label', async () => {
    const el = await mount({ items });
    for (const b of el.querySelectorAll('button')) {
      expect(b.textContent!.trim() !== '' || b.hasAttribute('aria-label')).toBe(true);
    }
  });
});

describe('<kanoza-player> folder playlist', () => {
  const apiItems = (from: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `f/v${from + i}.mp4`, title: `Video ${from + i}`, src: `https://x/v${from + i}.mp4`, format: 'MP4', playable: true, expiresAt: null }));
  const stubFetch = () => {
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = new URL(String(input), 'http://x');
      calls.push(url.pathname + url.search);
      const cursor = url.searchParams.get('cursor');
      const body = cursor ? { items: apiItems(11, 4), nextCursor: null } : { items: apiItems(1, 10), nextCursor: 'c2' };
      return new Response(JSON.stringify({ ...body, page: 1, pageSize: 10 }));
    });
    return calls;
  };
  afterEach(() => vi.unstubAllGlobals());

  it('loads a folder through the backend and pages with Prev/Next when there is no total', async () => {
    stubFetch();
    const el = await mount({ folder: 'f/' });
    expect(el.querySelectorAll('.kanoza-item')).toHaveLength(10);
    expect(el.textContent).toContain('Page 1');
    expect(el.querySelector('[aria-label="Page 1"]')).toBeNull();
    el.querySelector<HTMLButtonElement>('[aria-label="Next page"]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    expect(el.querySelectorAll('.kanoza-item')).toHaveLength(4);
    expect(el.querySelector('[aria-label="Next page"]')!.closest('li')!.classList.contains('disabled')).toBe(true);
  });

  it('shows a network error when the playlist request fails', async () => {
    vi.stubGlobal('fetch', async () => new Response('x', { status: 500 }));
    const el = await mount({ folder: 'f/' });
    expect(el.querySelector('.alert-danger')?.textContent).toContain('Could not load the playlist');
  });

  it('renews an expiring signed link and resumes at the same time', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    const soon = Date.now() + 60_100; // refresh fires ~100 ms from now
    const first = { id: 'a', title: 'A', src: 'https://x/a.mp4?sig=1', expiresAt: soon };
    const refresh = vi.fn(async () => ({ ...first, src: 'https://x/a.mp4?sig=2', expiresAt: Date.now() + 3_600_000 }));
    const provider = { list: async () => ({ items: [first], page: 1, pageSize: 10, totalCount: 1 }), refresh };
    const el = await mount({ provider });
    const video = el.querySelector('video')!;
    expect(video.src).toContain('sig=1');
    Object.defineProperty(video, 'currentTime', { value: 42, writable: true });
    await new Promise((r) => setTimeout(r, 400));
    await el.updateComplete;
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(video.src).toContain('sig=2');
    video.dispatchEvent(new Event('loadedmetadata'));
    expect(video.currentTime).toBe(42);
    expect(el.querySelector('.alert')).toBeNull();
    vi.restoreAllMocks();
  });

  it('shows "Refreshing access…" with the resume time while the new link is fetched', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    const first = { id: 'a', title: 'A', src: 'https://x/a.mp4?sig=1', expiresAt: Date.now() + 60_050 };
    const provider = { list: async () => ({ items: [first], page: 1, pageSize: 10, totalCount: 1 }), refresh: async () => { await gate; return { ...first, expiresAt: null }; } };
    const el = await mount({ provider });
    Object.defineProperty(el.querySelector('video')!, 'currentTime', { value: 362, writable: true });
    await new Promise((r) => setTimeout(r, 300));
    await el.updateComplete;
    expect(el.querySelector('.kanoza-overlay')?.textContent).toContain('Refreshing access');
    expect(el.querySelector('.kanoza-overlay')?.textContent).toContain('Resumes at 6:02');
    release();
    vi.restoreAllMocks();
  });
});
