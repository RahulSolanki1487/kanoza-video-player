import { bufferAhead, collectStats, StatsReporter, type VideoLike } from '../src/core/stats.js';
import type { Timers } from '../src/core/refresh-scheduler.js';

const ranges = (...r: [number, number][]) => ({ length: r.length, start: (i: number) => r[i]![0], end: (i: number) => r[i]![1] });

function video(over: Partial<VideoLike> = {}): VideoLike {
  return { buffered: ranges([0, 30]), currentTime: 10, playbackRate: 1, videoHeight: 720, getVideoPlaybackQuality: () => ({ droppedVideoFrames: 3, totalVideoFrames: 900 }), ...over };
}

describe('bufferAhead', () => {
  it('measures to the end of the range holding the playhead', () => {
    expect(bufferAhead(ranges([0, 30]), 10)).toBe(20);
    expect(bufferAhead(ranges([0, 5], [8, 30]), 9)).toBe(21);
  });
  it('is 0 when the playhead is not buffered, or nothing is buffered', () => {
    expect(bufferAhead(ranges([0, 5], [20, 30]), 10)).toBe(0);
    expect(bufferAhead(ranges(), 0)).toBe(0);
  });
  it('treats a playhead just before a range as inside it', () => {
    expect(bufferAhead(ranges([10.05, 20]), 10)).toBeCloseTo(10, 5);
  });
  it('never returns a negative number at the very end of a range', () => {
    expect(bufferAhead(ranges([0, 10]), 10)).toBe(0);
  });
});

describe('collectStats', () => {
  it('combines engine, level and video numbers', () => {
    const s = collectStats({ engine: 'hls.js', video: video(), live: false, engineStats: { bandwidthBps: 4_000_000 }, level: { bitrate: 2_500_000, height: 720 } });
    expect(s).toEqual({ engine: 'hls.js', bandwidthBps: 4_000_000, bitrate: 2_500_000, height: 720, bufferAheadSec: 20, droppedFrames: 3, totalFrames: 900, currentTime: 10, playbackRate: 1, live: false });
  });
  it('uses null for what is unknown: no engine stats, no level, no playback-quality API', () => {
    const s = collectStats({ engine: 'native', video: video({ videoHeight: 0, getVideoPlaybackQuality: undefined }), live: false });
    expect(s).toMatchObject({ bandwidthBps: null, bitrate: null, height: null, droppedFrames: null, totalFrames: null });
  });
  it('treats NaN, zero and negative estimates as unknown', () => {
    expect(collectStats({ engine: 'hls.js', video: video(), live: false, engineStats: { bandwidthBps: NaN }, level: { bitrate: 0, height: 0 } }))
      .toMatchObject({ bandwidthBps: null, bitrate: null, height: 720 });
  });
  it('falls back to the decoded video height when the level has none', () => {
    expect(collectStats({ engine: 'shaka', video: video({ videoHeight: 480 }), live: true, level: { bitrate: 1, height: 0 } }).height).toBe(480);
  });
  it('keeps 0 dropped frames as 0, not null', () => {
    const s = collectStats({ engine: 'native', video: video({ getVideoPlaybackQuality: () => ({ droppedVideoFrames: 0, totalVideoFrames: 0 }) }), live: false });
    expect(s.droppedFrames).toBe(0);
  });
});

class FakeTimers implements Timers {
  private next = 1;
  readonly pending = new Map<number, { fn: () => void; ms: number }>();
  set(fn: () => void, ms: number): number { const id = this.next++; this.pending.set(id, { fn, ms }); return id; }
  clear(handle: unknown): void { this.pending.delete(handle as number); }
  now(): number { return 0; }
  /** Fires the one pending timer. */
  fire(): void { const [[id, t]] = [...this.pending]; this.pending.delete(id!); t!.fn(); }
}

describe('StatsReporter', () => {
  it('samples on each interval until stopped, with one timer pending at a time', () => {
    const timers = new FakeTimers(); const sample = vi.fn();
    const r = new StatsReporter(timers);
    r.start(5000, sample);
    expect(r.active).toBe(true);
    expect([...timers.pending.values()].map((t) => t.ms)).toEqual([5000]);
    timers.fire(); timers.fire();
    expect(sample).toHaveBeenCalledTimes(2);
    expect(timers.pending.size).toBe(1);
    r.stop();
    expect(r.active).toBe(false);
    expect(timers.pending.size).toBe(0);
  });
  it('restarting replaces the previous schedule', () => {
    const timers = new FakeTimers(); const r = new StatsReporter(timers);
    r.start(1000, vi.fn()); r.start(2000, vi.fn());
    expect([...timers.pending.values()].map((t) => t.ms)).toEqual([2000]);
  });
  it('does nothing for an interval of 0 or less (disabled)', () => {
    const timers = new FakeTimers(); const r = new StatsReporter(timers);
    r.start(0, vi.fn()); r.start(-5, vi.fn()); r.start(NaN, vi.fn());
    expect(r.active).toBe(false);
    expect(timers.pending.size).toBe(0);
  });
  it('stopping from inside the sample does not reschedule', () => {
    const timers = new FakeTimers(); const r = new StatsReporter(timers);
    r.start(1000, () => r.stop());
    timers.fire();
    expect(timers.pending.size).toBe(0);
  });
});
