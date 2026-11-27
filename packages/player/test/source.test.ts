import { detectSourceType, formatLabel, getExtension, selectEngine, type Capabilities } from '../src/core/source.js';

const caps = (over: Partial<Capabilities> = {}): Capabilities => ({ mse: true, nativeHls: false, canPlayType: () => true, ...over });

describe('getExtension', () => {
  it('ignores query and hash so signed URLs work', () => {
    expect(getExtension('https://x/a/b.m3u8?sig=abc.def#t=1')).toBe('m3u8');
    expect(getExtension('https://x/a/noext')).toBe('');
  });
});

describe('detectSourceType', () => {
  it.each([
    ['https://x/a.m3u8', 'hls'], ['https://x/a.mpd?x=1', 'dash'], ['rtmp://h/live/cam', 'rtmp'],
    ['RTMPS://h/live/cam', 'rtmp'], ['https://x/a.mp4', 'progressive'],
  ])('%s → %s', (src, type) => expect(detectSourceType({ src })).toBe(type));
  it('explicit type wins', () => expect(detectSourceType({ src: 'https://x/live', type: 'hls' })).toBe('hls'));
});

describe('selectEngine', () => {
  it('rejects RTMP', () => expect(selectEngine({ src: 'rtmp://h/x' }, caps())).toEqual({ ok: false, reason: 'rtmp' }));
  it('uses hls.js when MSE exists', () => expect(selectEngine({ src: 'a.m3u8' }, caps({ nativeHls: true }))).toMatchObject({ ok: true, engine: 'hls' }));
  it('falls back to native HLS without MSE (iOS 16)', () => expect(selectEngine({ src: 'a.m3u8' }, caps({ mse: false, nativeHls: true }))).toMatchObject({ engine: 'native-hls' }));
  it('prefer-native-hls reverses the order', () => expect(selectEngine({ src: 'a.m3u8' }, caps({ nativeHls: true, preferNativeHls: true }))).toMatchObject({ engine: 'native-hls' }));
  it('rejects HLS with no support at all', () => expect(selectEngine({ src: 'a.m3u8' }, caps({ mse: false }))).toMatchObject({ ok: false, reason: 'unsupported' }));
  it('flags AVI as needs conversion', () => expect(selectEngine({ src: 'a.avi' }, caps())).toEqual({ ok: false, reason: 'needs-conversion', format: 'AVI' }));
  it('honours playable:false', () => expect(selectEngine({ src: 'a.mp4', playable: false }, caps())).toMatchObject({ reason: 'needs-conversion' }));
  it('plays MP4 natively', () => expect(selectEngine({ src: 'a.mp4' }, caps())).toEqual({ ok: true, engine: 'native', type: 'progressive' }));
  it('rejects a container the browser cannot probe', () => expect(selectEngine({ src: 'a.webm' }, caps({ canPlayType: () => false }))).toMatchObject({ reason: 'unsupported' }));
  it('plays DASH through Shaka when MSE exists', () => expect(selectEngine({ src: 'a.mpd?sig=1' }, caps())).toEqual({ ok: true, engine: 'dash', type: 'dash' }));
  it('DASH needs MSE', () => expect(selectEngine({ src: 'a.mpd' }, caps({ mse: false }))).toMatchObject({ ok: false, reason: 'unsupported', format: 'DASH' }));
});

describe('formatLabel', () => {
  it('labels by type or extension', () => {
    expect(formatLabel({ src: 'a.m3u8' })).toBe('HLS');
    expect(formatLabel({ src: 'a.mp4' })).toBe('MP4');
    expect(formatLabel({ src: 'a.webm' })).toBe('WEBM');
  });
});
