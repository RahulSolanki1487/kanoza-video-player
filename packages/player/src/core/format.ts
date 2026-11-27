/** 3725 → "1:02:05", 222 → "3:42". Unknown or invalid → "--:--". */
export function formatTime(seconds: number | undefined | null): string {
  if (seconds === undefined || seconds === null || !Number.isFinite(seconds) || seconds < 0) return '--:--';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** Live readout: 0 → "Live", 12.4 → "12s behind live", 130 → "2:10 behind live". */
export function formatBehindLive(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 2) return 'Live';
  if (seconds < 60) return `${Math.round(seconds)}s behind live`;
  return `${formatTime(seconds)} behind live`;
}

export function formatSpeed(rate: number): string {
  return `${Number.isInteger(rate) ? rate : rate.toString()}×`;
}

/** Quality button text. */
export function formatQualityLabel(auto: boolean, currentHeight: number): string {
  if (auto) return currentHeight > 0 ? `Auto (${currentHeight}p)` : 'Auto';
  return currentHeight > 0 ? `${currentHeight}p` : 'Quality';
}
