import type { PlaylistItem } from '@kanoza/react-video-player';

const VTT = 'data:text/vtt;charset=utf-8,' + encodeURIComponent('WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nHello from Kanoza captions\n\n00:00:05.000 --> 00:00:10.000\nSwitch languages from the CC menu\n');
const FLOWER = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';

export const vodItems: PlaylistItem[] = [
  { id: 'apple', title: 'Apple bipbop (HLS)', src: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_adv_example_hevc/master.m3u8', type: 'hls' },
  { id: 'mux', title: 'Mux test stream (HLS)', src: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', type: 'hls' },
  { id: 'dash', title: 'Big Buck Bunny (DASH)', src: 'https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd', type: 'dash' },
  { id: 'flower', title: 'Flower with captions (MP4)', src: FLOWER, durationSec: 29, tracks: [{ src: VTT, label: 'English', lang: 'en', default: true }, { src: VTT, label: 'Español', lang: 'es' }] },
  { id: 'avi', title: 'Field demo (raw)', src: 'https://example.com/field-demo.avi', durationSec: 464, playable: false },
  { id: 'rtmp', title: 'Camera 1 (RTMP)', src: 'rtmp://example.com/live/cam1' },
  // Extra rows so paging (10 per page) can be tried in the local-array mode.
  ...Array.from({ length: 8 }, (_, i): PlaylistItem => ({ id: `extra-${i + 1}`, title: `Extra video ${i + 1}`, src: FLOWER, durationSec: 29 })),
];

/** The live design: a stream that is live, one reconnecting and one that ended. */
export const liveItems: PlaylistItem[] = [
  { id: 'hls-live', title: 'Live HLS (Unified Streaming test)', src: 'https://demo.unified-streaming.com/k8s/live/stable/scte35.isml/.m3u8', type: 'hls', live: true, status: 'live' },
  { id: 'dash-live', title: 'Live DASH (DASH-IF test)', src: 'https://livesim2.dashif.org/livesim2/testpic_2s/Manifest.mpd', type: 'dash', live: true, status: 'live' },
  { id: 'warehouse', title: 'Warehouse camera', src: 'https://example.invalid/warehouse/live.m3u8', type: 'hls', live: true, status: 'reconnecting', statusNote: 'Signal dropped 0:20 ago' },
  { id: 'townhall', title: 'Town hall webinar', src: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', type: 'hls', status: 'ended', statusNote: 'Recording available' },
];

export const FOLDER = 'projects/onboarding/';
export const API_URL: string = (import.meta as unknown as { env: Record<string, string | undefined> }).env.VITE_API_URL ?? 'http://localhost:3000/api/videos';
