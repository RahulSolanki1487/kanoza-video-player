import '../src/define.js';
import type { KanozaPlayer } from '../src/kanoza-player.js';
import type { PlaybackStats } from '../src/types.js';

async function mount(props: Partial<KanozaPlayer> = {}): Promise<KanozaPlayer> {
  const el = document.createElement('kanoza-player') as KanozaPlayer;
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const video = (el: KanozaPlayer) => el.querySelector('video') as HTMLVideoElement;
const collect = (el: KanozaPlayer) => { const got: PlaybackStats[] = []; el.addEventListener('kanoza-stats', (e) => got.push((e as CustomEvent<PlaybackStats>).detail)); return got; };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ''; });

describe('kanoza-stats event', () => {
  it('fires every statsInterval while playing, and stops when playback stops', async () => {
    const el = await mount({ statsInterval: 1000 });
    const got = collect(el);
    video(el).dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(3000);
    expect(got).toHaveLength(3);
    video(el).dispatchEvent(new Event('pause')); // sends one final sample
    expect(got).toHaveLength(4);
    vi.advanceTimersByTime(5000);
    expect(got).toHaveLength(4);
  });

  it('defaults to every 5 seconds', async () => {
    const el = await mount();
    const got = collect(el);
    video(el).dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(4999);
    expect(got).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(got).toHaveLength(1);
  });

  it('statsInterval 0 turns it off, including the final sample', async () => {
    const el = await mount({ statsInterval: 0 });
    const got = collect(el);
    video(el).dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(60_000);
    video(el).dispatchEvent(new Event('pause'));
    expect(got).toHaveLength(0);
  });

  it('raises very short intervals to 500 ms so a page cannot flood its own listeners', async () => {
    const el = await mount({ statsInterval: 10 });
    const got = collect(el);
    video(el).dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(1000);
    expect(got).toHaveLength(2);
  });

  it('does not send a final sample on pause if it never started, and stops at the end of the video', async () => {
    const el = await mount({ statsInterval: 1000 });
    const got = collect(el);
    video(el).dispatchEvent(new Event('pause'));
    expect(got).toHaveLength(0);
    video(el).dispatchEvent(new Event('play'));
    video(el).dispatchEvent(new Event('ended'));
    vi.advanceTimersByTime(5000);
    expect(got).toHaveLength(0);
  });

  it('stops when the element is removed from the page', async () => {
    const el = await mount({ statsInterval: 1000 });
    const got = collect(el);
    video(el).dispatchEvent(new Event('play'));
    el.remove();
    vi.advanceTimersByTime(5000);
    expect(got).toHaveLength(0);
  });

  it('the event bubbles through the page and carries the full sample', async () => {
    const el = await mount({ statsInterval: 1000 });
    const seen: PlaybackStats[] = [];
    document.addEventListener('kanoza-stats', (e) => seen.push((e as CustomEvent<PlaybackStats>).detail), { once: true });
    video(el).dispatchEvent(new Event('play'));
    vi.advanceTimersByTime(1000);
    expect(Object.keys(seen[0]!).sort()).toEqual(['bandwidthBps', 'bitrate', 'bufferAheadSec', 'currentTime', 'droppedFrames', 'engine', 'height', 'live', 'playbackRate', 'totalFrames']);
  });
});

describe('getStats()', () => {
  it('works before anything plays: no engine, nothing buffered, unknowns are null', async () => {
    const el = await mount();
    expect(el.getStats()).toMatchObject({ engine: 'none', bufferAheadSec: 0, bandwidthBps: null, bitrate: null, playbackRate: 1, live: false });
  });
});
