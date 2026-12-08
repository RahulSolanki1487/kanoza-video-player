'use client';
// Next.js App Router: this wrapper uses React hooks, so it must run as a client component.
// Registers <kanoza-player> even if a bundler tree-shakes the class import.
import '@kanoza/player/define';
import { KanozaPlayer, type PlaybackStats } from '@kanoza/player';
import { createComponent, type EventName } from '@lit/react';
import React from 'react';

export type {
  AbrOptions, PlaybackStats, PlaylistItem, PlaylistPage, PlaylistProvider, PlayerError, QualityLevel, ThemeMode, VideoSource,
} from '@kanoza/player';
export { StaticProvider } from '@kanoza/player';

type Detail<T> = CustomEvent<T>;

/** `<KanozaPlayer>` for React: typed props and `on…` event callbacks. */
export const Player = createComponent({
  tagName: 'kanoza-player',
  elementClass: KanozaPlayer,
  react: React,
  events: {
    onReady: 'kanoza-ready' as EventName<Detail<{ source: unknown }>>,
    onPlay: 'kanoza-play' as EventName<CustomEvent>,
    onPause: 'kanoza-pause' as EventName<CustomEvent>,
    onEnded: 'kanoza-ended' as EventName<CustomEvent>,
    onSourceChange: 'kanoza-source-change' as EventName<Detail<{ source: unknown }>>,
    onSelect: 'kanoza-select' as EventName<Detail<{ item: unknown }>>,
    onPageChange: 'kanoza-page-change' as EventName<Detail<{ page: number }>>,
    onLevels: 'kanoza-levels' as EventName<Detail<{ levels: unknown[] }>>,
    onQualityChange: 'kanoza-quality-change' as EventName<Detail<{ id: number | 'auto'; auto: boolean }>>,
    onStats: 'kanoza-stats' as EventName<Detail<PlaybackStats>>,
    onError: 'kanoza-error' as EventName<Detail<{ code: string; message: string; recoverable: boolean }>>,
  },
});

export { KanozaPlayer };
