import { Player, type PlaylistItem } from '@kanoza/react-video-player';
import { useState } from 'react';
import { API_URL, FOLDER, liveItems, vodItems } from './demo-data';

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark' | 'auto'>('light');
  const [thumbs, setThumbs] = useState(true);
  const [last, setLast] = useState('');
  const initial = new URLSearchParams(location.search).get('mode');
  const [mode, setMode] = useState<'static' | 'live' | 'folder'>(initial === 'folder' || initial === 'live' ? initial : 'static');
  return (
    <div className="container py-4" data-bs-theme={theme === 'auto' ? undefined : theme}>
      <div className="d-flex gap-3 align-items-center mb-3 flex-wrap">
        <h1 className="h4 mb-0 me-auto">Kanoza demo (React)</h1>
        <select className="form-select form-select-sm w-auto" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} aria-label="Playlist source">
          <option value="static">Local array</option><option value="live">Live streams</option><option value="folder">Folder (API)</option>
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
        {...(mode === 'folder' ? { folder: FOLDER, providerUrl: API_URL } : { items: mode === 'live' ? liveItems : vodItems })}
        heading={mode === 'folder' ? 'Onboarding videos' : mode === 'live' ? 'Live streams' : 'Demo videos'}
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
