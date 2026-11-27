import { formatBehindLive, formatQualityLabel, formatSpeed, formatTime } from '../src/core/format.js';

describe('formatTime', () => {
  it.each([[0, '0:00'], [222, '3:42'], [3725, '1:02:05'], [59.9, '0:59'], [NaN, '--:--'], [-1, '--:--'], [Infinity, '--:--'], [undefined, '--:--']])(
    '%s → %s', (v, out) => expect(formatTime(v as number)).toBe(out));
});
describe('formatBehindLive', () => {
  it('reads Live near the edge', () => expect(formatBehindLive(1)).toBe('Live'));
  it('seconds as m:ss', () => expect(formatBehindLive(42)).toBe('−0:42 behind live'));
  it('minutes', () => expect(formatBehindLive(130)).toBe('−2:10 behind live'));
});
describe('quality + speed labels', () => {
  it('auto with height', () => expect(formatQualityLabel(true, 720)).toBe('Auto (720p)'));
  it('auto unknown', () => expect(formatQualityLabel(true, 0)).toBe('Auto'));
  it('manual', () => expect(formatQualityLabel(false, 1080)).toBe('1080p'));
  it('speed', () => { expect(formatSpeed(1)).toBe('1×'); expect(formatSpeed(1.5)).toBe('1.5×'); });
});
