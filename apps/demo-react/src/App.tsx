import { Player, type PlaylistItem } from '@kinora/react';
import { useState } from 'react';

const items: PlaylistItem[] = [
  { id: 'apple', title: 'Apple bipbop (HLS)', src: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_adv_example_hevc/master.m3u8', type: 'hls' },
  { id: 'mux', title: 'Mux test stream (HLS)', src: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', type: 'hls' },
  { id: 'bunny', title: 'Flower (MP4)', src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', durationSec: 29 },
  { id: 'sintel', title: 'Flower again (MP4)', src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4', durationSec: 29 },
  { id: 'avi', title: 'Field demo (raw)', src: 'https://example.com/field-demo.avi', durationSec: 464, playable: false },
  { id: 'rtmp', title: 'Camera 1 (RTMP)', src: 'rtmp://example.com/live/cam1' },
  ...Array.from({ length: 14 }, (_, i): PlaylistItem => ({
    id: `extra-${i}`, title: `Extra video ${i + 1}`, src: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  })),
];

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>('light');
  const [thumbs, setThumbs] = useState(true);
  const [last, setLast] = useState('');
  const [mode, setMode] = useState<'static' | 'folder'>(new URLSearchParams(location.search).get('mode') === 'folder' ? 'folder' : 'static');
  const api = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/videos';
  return (
    <div className="container py-4" data-bs-theme={theme === 'auto' ? undefined : theme}>
      <div className="d-flex gap-3 align-items-center mb-3 flex-wrap">
        <h1 className="h4 mb-0 me-auto">Kinora demo (React)</h1>
        <select className="form-select form-select-sm w-auto" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} aria-label="Playlist source">
          <option value="static">Local array</option><option value="folder">Folder (API)</option>
        </select>
        <select className="form-select form-select-sm w-auto" value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)} aria-label="Theme">
          <option value="light">Light</option><option value="dark">Dark</option><option value="auto">Auto</option>
        </select>
        <div className="form-check mb-0">
          <input className="form-check-input" id="thumbs" type="checkbox" checked={thumbs} onChange={(e) => setThumbs(e.target.checked)} />
          <label className="form-check-label" htmlFor="thumbs">Thumbnails</label>
        </div>
      </div>
      <Player
        key={mode}
        {...(mode === 'folder' ? { folder: 'projects/onboarding/', providerUrl: api } : { items })}
        heading={mode === 'folder' ? 'Onboarding videos' : 'Demo videos'}
        theme={theme}
        hideThumbnails={!thumbs}
        autoplayNext
        onSelect={(e) => setLast(`select: ${(e.detail.item as PlaylistItem).title}`)}
        onError={(e) => setLast(`error: ${e.detail.code}`)}
        onQualityChange={(e) => setLast(`quality: ${String(e.detail.id)}`)}
      />
      <p className="text-body-secondary small mt-3 mb-0">Last event: {last || '–'}</p>
    </div>
  );
}
