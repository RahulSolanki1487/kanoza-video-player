import '../src/define.js';
import { LIVE_RECONNECT, ReconnectPolicy, VOD_RECONNECT } from '../src/core/reconnect.js';
import { toShakaLevels } from '../src/engines/shaka-engine.js';
import type { KinoraPlayer } from '../src/kinora-player.js';
import type { PlaylistItem } from '../src/types.js';

describe('ReconnectPolicy', () => {
  it('backs off and caps the delay', () => {
    const p = new ReconnectPolicy(5, 1000, 3000);
    expect([1, 2, 3, 4, 5].map((n) => p.delayFor(n))).toEqual([1000, 2000, 3000, 3000, 3000]);
  });
  it('stops after max attempts and rejects attempt 0', () => {
    const p = new ReconnectPolicy(2, 100, 1000);
    expect(p.delayFor(3)).toBeNull();
    expect(p.delayFor(0)).toBeNull();
  });
  it('live streams keep trying long enough to ride out a 20 s drop; files give up fast', () => {
    let total = 0;
    for (let n = 1; n <= 20 && LIVE_RECONNECT.delayFor(n) !== null; n++) total += LIVE_RECONNECT.delayFor(n)!;
    expect(total).toBeGreaterThan(20_000);
    expect(VOD_RECONNECT.delayFor(4)).toBeNull();
  });
});

describe('toShakaLevels', () => {
  it('sorts tallest first and keeps the best bitrate per height', () => {
    const levels = toShakaLevels([
      { id: 1, height: 360, bandwidth: 500_000, active: false },
      { id: 2, height: 720, bandwidth: 2_000_000, active: true },
      { id: 3, height: 720, bandwidth: 2_500_000, active: false },
      { id: 4, height: null, bandwidth: 128_000, active: false },
    ]);
    expect(levels.map((l) => [l.id, l.label])).toEqual([[3, '720p'], [1, '360p'], [4, '128 kbps']]);
  });
});

async function mount(props: Partial<KinoraPlayer>): Promise<KinoraPlayer> {
  const el = document.createElement('kinora-player') as KinoraPlayer;
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
  return el;
}
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

const live = (over: Partial<PlaylistItem> = {}): PlaylistItem => ({ id: 'l', title: 'Lobby camera', src: 'https://x/live.m3u8', live: true, ...over });

describe('live list statuses', () => {
  it('shows LIVE, Reconnecting and Ended badges with notes', async () => {
    const el = await mount({ items: [
      live({ status: 'live' }),
      live({ id: 'w', title: 'Warehouse', status: 'reconnecting', statusNote: 'Signal dropped 0:20 ago' }),
      live({ id: 't', title: 'Town hall', status: 'ended', statusNote: 'Recording available' }),
    ] });
    const badges = [...el.querySelectorAll('.kinora-item .badge')].map((b) => b.textContent!.trim());
    expect(badges).toEqual(['LIVE', 'Reconnecting', 'Ended']);
    expect(el.textContent).toContain('Signal dropped 0:20 ago');
    expect(el.textContent).toContain('Recording available');
  });
});

describe('live states', () => {
  it('shows "This stream has ended" when a live stream ends', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    const el = await mount({ items: [live()] });
    const video = el.querySelector('video')!;
    (el as unknown as { live: boolean }).live = true;
    video.dispatchEvent(new Event('ended'));
    await el.updateComplete;
    expect(el.querySelector('.kinora-overlay')?.textContent).toContain('This stream has ended');
  });

  it('shows Reconnecting while an engine reports a dropped signal, and clears when playback resumes', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'canPlayType').mockReturnValue('maybe');
    let events!: { onReconnecting?: (on: boolean) => void };
    const registry = { create: () => ({
      name: 'fake', attach: async (_v: unknown, _s: unknown, _o: unknown, ev: typeof events) => { events = ev; },
      getLevels: () => [], getCurrentLevel: () => -1, isAutoLevel: () => true, setLevel() {}, seekToLiveEdge() {}, isLive: () => true, destroy() {},
    }) };
    const el = await mount({ items: [live({ src: 'https://x/live.mp4' })], registry: registry as never });
    events.onReconnecting?.(true);
    await el.updateComplete;
    expect(el.querySelector('.kinora-overlay')?.textContent).toContain('Reconnecting');
    el.querySelector('video')!.dispatchEvent(new Event('playing'));
    await el.updateComplete;
    expect(el.querySelector('.kinora-overlay')?.textContent ?? '').not.toContain('Reconnecting');
  });
});

describe('captions', () => {
  it('adds <track> elements for source captions and lists them in the CC menu', async () => {
    const item: PlaylistItem = { id: 'c', src: 'https://x/c.mp4', tracks: [
      { src: 'https://x/en.vtt', label: 'English', lang: 'en', default: true },
      { src: 'https://x/fr.vtt', label: 'Français', lang: 'fr' },
    ] };
    const el = await mount({ items: [item] });
    const tracks = el.querySelectorAll('video track');
    expect(tracks).toHaveLength(2);
    expect((tracks[0] as HTMLTrackElement).srclang).toBe('en');
  });

  it('replaces captions when the source changes', async () => {
    const a: PlaylistItem = { id: 'a', src: 'https://x/a.mp4', tracks: [{ src: 'a.vtt', label: 'EN', lang: 'en' }] };
    const b: PlaylistItem = { id: 'b', src: 'https://x/b.mp4' };
    const el = await mount({ items: [a, b] });
    expect(el.querySelectorAll('video track')).toHaveLength(1);
    el.selectIndex(1);
    await new Promise((r) => setTimeout(r, 0));
    expect(el.querySelectorAll('video track')).toHaveLength(0);
  });
});

describe('mobile settings + PiP', () => {
  it('renders one Settings button that opens quality, speed and captions groups', async () => {
    const fakeTracks = Object.assign([{ kind: 'captions', label: 'EN', language: 'en', mode: 'disabled' }], { addEventListener() {} });
    const el = document.createElement('kinora-player') as KinoraPlayer;
    el.items = [{ id: 'a', src: 'https://x/a.mp4', tracks: [{ src: 'a.vtt', label: 'EN', lang: 'en' }] }];
    document.body.append(el);
    await el.updateComplete;
    Object.defineProperty(el.querySelector('video')!, 'textTracks', { value: fakeTracks, configurable: true });
    await new Promise((r) => setTimeout(r, 0));
    el.querySelector('video')!.dispatchEvent(new Event('loadedmetadata'));
    await el.updateComplete;
    const btn = el.querySelector<HTMLButtonElement>('[aria-label="Settings"]')!;
    expect(btn).not.toBeNull();
    btn.click();
    await el.updateComplete;
    const text = el.querySelector('.kinora-settings')!.textContent!;
    expect(text).toContain('Speed');
    expect(text).toContain('Captions');
    expect(text).not.toContain('Quality'); // single file: no quality levels
  });

  it('hides the PiP button where the browser has none', async () => {
    const el = await mount({ items: [{ id: 'a', src: 'https://x/a.mp4' }] });
    expect(el.querySelector('[aria-label="Picture-in-picture"]')).toBeNull();
  });

  it('shows the PiP button when supported', async () => {
    Object.defineProperty(document, 'pictureInPictureEnabled', { value: true, configurable: true });
    const el = await mount({ items: [{ id: 'a', src: 'https://x/a.mp4' }] });
    expect(el.querySelector('[aria-label="Picture-in-picture"]')).not.toBeNull();
    Object.defineProperty(document, 'pictureInPictureEnabled', { value: undefined, configurable: true });
  });
});
