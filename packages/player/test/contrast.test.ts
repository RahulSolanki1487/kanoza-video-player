import { contrastRatio, parseColor, pickContrastColor } from '../src/core/contrast.js';
import { resolveTheme } from '../src/core/theme.js';

describe('parseColor', () => {
  it('parses hex and rgb', () => {
    expect(parseColor('#0d6efd')).toEqual({ r: 13, g: 110, b: 253 });
    expect(parseColor('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseColor('rgb(1, 2, 3)')).toEqual({ r: 1, g: 2, b: 3 });
    expect(parseColor('banana')).toBeNull();
  });
});
describe('contrastRatio', () => {
  it('black on white is 21', () => expect(contrastRatio({ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 })).toBeCloseTo(21, 0));
});
describe('pickContrastColor', () => {
  it('white on Bootstrap blue', () => expect(pickContrastColor('#0d6efd')).toBe('#ffffff'));
  it('black on yellow', () => expect(pickContrastColor('#ffc107')).toBe('#000000'));
  it('black on light mint', () => expect(pickContrastColor('#a7f3d0')).toBe('#000000'));
  it('white on dark navy', () => expect(pickContrastColor('#0b1d3a')).toBe('#ffffff'));
  it('falls back to white for unknown colours', () => expect(pickContrastColor('var(--x)')).toBe('#ffffff'));
});
describe('resolveTheme', () => {
  it('forced modes win', () => { expect(resolveTheme('dark', 'light', false)).toBe('dark'); expect(resolveTheme('light', 'dark', true)).toBe('light'); });
  it('auto follows the site, else the device', () => {
    expect(resolveTheme('auto', 'dark', false)).toBe('dark');
    expect(resolveTheme('auto', null, true)).toBe('dark');
    expect(resolveTheme('auto', null, false)).toBe('light');
  });
  it('unset inherits', () => expect(resolveTheme(undefined, 'dark', true)).toBeNull());
});
