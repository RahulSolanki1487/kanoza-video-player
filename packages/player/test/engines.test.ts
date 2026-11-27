import { PlaybackController } from '../src/core/playback-controller.js';
import { shortcutFor } from '../src/core/shortcuts.js';
import { capLevelIndex, toQualityLevels } from '../src/engines/hls-engine.js';
import { EngineRegistry } from '../src/engines/engine-registry.js';
import type { PlaybackEngine } from '../src/types.js';

const fakeEngine = (): PlaybackEngine & { destroyed: boolean } => ({
  name: 'fake', destroyed: false,
  async attach() {}, getLevels: () => [], getCurrentLevel: () => -1, isAutoLevel: () => true,
  setLevel() {}, seekToLiveEdge() {}, isLive: () => false,
  destroy() { this.destroyed = true; },
});
const listener = () => ({ onLevels: vi.fn(), onLevelChange: vi.fn(), onError: vi.fn(), onRejected: vi.fn() });
const opts = { abr: {}, dataSaver: false };
const caps = { mse: true, nativeHls: false, canPlayType: () => true };

describe('hls helpers', () => {
  const raw = [{ height: 360, bitrate: 800_000 }, { height: 1080, bitrate: 5_000_000 }, { height: 720, bitrate: 2_500_000 }];
  it('sorts levels tallest first and keeps hls.js ids', () => {
    const levels = toQualityLevels(raw);
    expect(levels.map((l) => l.label)).toEqual(['1080p', '720p', '360p']);
    expect(levels.map((l) => l.id)).toEqual([1, 2, 0]);
  });
  it('labels height-less levels by bitrate', () => expect(toQualityLevels([{ height: 0, bitrate: 128_000 }])[0]!.label).toBe('128 kbps'));
  it('caps at maxHeight', () => {
    expect(capLevelIndex(raw, 480)).toBe(0);
    expect(capLevelIndex(raw, 720)).toBe(2);
    expect(capLevelIndex(raw, undefined)).toBe(-1);
    expect(capLevelIndex(raw, 100)).toBe(-1);
  });
});

describe('PlaybackController', () => {
  const video = document.createElement('video');
  it('reports RTMP as rejected without creating an engine', async () => {
    const registry = new EngineRegistry();
    const l = listener();
    await new PlaybackController(video, registry, () => caps).load({ src: 'rtmp://h/live' }, opts, l);
    expect(l.onRejected).toHaveBeenCalledWith(expect.objectContaining({ code: 'RTMP_NOT_SUPPORTED', recoverable: false }));
  });
  it('names the file type for needs-conversion', async () => {
    const l = listener();
    await new PlaybackController(video, new EngineRegistry(), () => caps).load({ src: 'a.avi', title: 'Field demo.avi' }, opts, l);
    expect(l.onRejected.mock.calls[0]![0].message).toContain('an AVI file');
  });
  it('destroys the previous engine when a new source loads', async () => {
    const engines: ReturnType<typeof fakeEngine>[] = [];
    const registry = new EngineRegistry().register('native', () => { const e = fakeEngine(); engines.push(e); return e; });
    const c = new PlaybackController(video, registry, () => caps);
    await c.load({ src: 'a.mp4' }, opts, listener());
    await c.load({ src: 'b.mp4' }, opts, listener());
    expect(engines[0]!.destroyed).toBe(true);
    expect(engines[1]!.destroyed).toBe(false);
  });
  it('ignores events from a superseded engine', async () => {
    let first: ((e: Parameters<PlaybackEngine['attach']>[3]) => void) | undefined;
    const registry = new EngineRegistry();
    let n = 0;
    registry.register('native', () => { const e = fakeEngine(); if (n++ === 0) e.attach = async (_v, _s, _o, ev) => { first = () => ev.onError({ code: 'NETWORK_ERROR', message: 'x', recoverable: true }); }; return e; });
    const c = new PlaybackController(video, registry, () => caps);
    const l = listener();
    await c.load({ src: 'a.mp4' }, opts, l);
    await c.load({ src: 'b.mp4' }, opts, listener());
    first!({} as never);
    expect(l.onError).not.toHaveBeenCalled();
  });
});

describe('shortcutFor', () => {
  it.each([[' ', 'toggle-play'], ['k', 'toggle-play'], ['K', 'toggle-play'], ['m', 'toggle-mute'], ['f', 'fullscreen'], ['n', 'next'], ['p', 'previous']])('%s', (key, type) =>
    expect(shortcutFor(key)).toMatchObject({ type }));
  it('arrows seek and change volume', () => {
    expect(shortcutFor('ArrowLeft')).toEqual({ type: 'seek', delta: -5 });
    expect(shortcutFor('ArrowUp')).toMatchObject({ type: 'volume', delta: 0.1 });
  });
  it('ignores modified and unknown keys', () => { expect(shortcutFor('f', { ctrl: true })).toBeNull(); expect(shortcutFor('x')).toBeNull(); });
});
