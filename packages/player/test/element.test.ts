import '../src/define.js';
import type { KinoraPlayer } from '../src/kinora-player.js';
import type { PlaylistItem } from '../src/types.js';

const items: PlaylistItem[] = Array.from({ length: 24 }, (_, i) => ({
  id: `v${i + 1}`, title: `Video ${i + 1}`, src: `https://x/v${i + 1}.mp4`, durationSec: 60 + i,
  ...(i === 6 ? { src: 'https://x/v7.avi', playable: false } : {}),
  ...(i === 7 ? { src: 'rtmp://h/live/cam' } : {}),
}));

async function mount(props: Partial<KinoraPlayer> = {}): Promise<KinoraPlayer> {
  const el = document.createElement('kinora-player') as KinoraPlayer;
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
  return el;
}
afterEach(() => { document.body.innerHTML = ''; });

describe('<kinora-player>', () => {
  it('renders in light DOM with no shadow root', async () => {
    const el = await mount({ items });
    expect(el.shadowRoot).toBeNull();
    expect(el.querySelector('video')).not.toBeNull();
  });

  it('shows 10 items, a count and numbered pages', async () => {
    const el = await mount({ items });
    expect(el.querySelectorAll('.kinora-item')).toHaveLength(10);
    expect(el.textContent).toContain('24 videos');
    expect(el.textContent).toContain('1–10 of 24');
    expect(el.querySelectorAll('.pagination .page-item')).toHaveLength(5);
  });

  it('goes to page 3 and shows the remaining 4', async () => {
    const el = await mount({ items });
    await el.goToPage(3);
    await el.updateComplete;
    expect(el.querySelectorAll('.kinora-item')).toHaveLength(4);
  });

  it('shows the Needs conversion badge', async () => {
    const el = await mount({ items });
    expect(el.querySelector('.badge')?.textContent).toBe('Needs conversion');
  });

  it('hide-thumbnails removes thumbs', async () => {
    const el = await mount({ items, hideThumbnails: true });
    expect(el.querySelector('.kinora-thumb')).toBeNull();
    expect(el.querySelector('.kinora-item .kinora-dur')).not.toBeNull();
  });

  it('search filters the list', async () => {
    const el = await mount({ items });
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'Video 2';
    input.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    expect(el.querySelectorAll('.kinora-item').length).toBe(6); // 2, 20-24
  });

  it('shows the RTMP message and fires kinora-error', async () => {
    const el = await mount({ items });
    const errors: string[] = [];
    el.addEventListener('kinora-error', (e) => errors.push((e as CustomEvent).detail.code));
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
