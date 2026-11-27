// Registers <kinora-player> even if a bundler tree-shakes the class import.
import '@kinora/player/define';
import { KinoraPlayer } from '@kinora/player';
import { createComponent, type EventName } from '@lit/react';
import React from 'react';

export type {
  AbrOptions, PlaylistItem, PlaylistPage, PlaylistProvider, PlayerError, QualityLevel, ThemeMode, VideoSource,
} from '@kinora/player';
export { StaticProvider } from '@kinora/player';

type Detail<T> = CustomEvent<T>;

/** `<KinoraPlayer>` for React: typed props and `on…` event callbacks. */
export const Player = createComponent({
  tagName: 'kinora-player',
  elementClass: KinoraPlayer,
  react: React,
  events: {
    onReady: 'kinora-ready' as EventName<Detail<{ source: unknown }>>,
    onPlay: 'kinora-play' as EventName<CustomEvent>,
    onPause: 'kinora-pause' as EventName<CustomEvent>,
    onEnded: 'kinora-ended' as EventName<CustomEvent>,
    onSourceChange: 'kinora-source-change' as EventName<Detail<{ source: unknown }>>,
    onSelect: 'kinora-select' as EventName<Detail<{ item: unknown }>>,
    onPageChange: 'kinora-page-change' as EventName<Detail<{ page: number }>>,
    onLevels: 'kinora-levels' as EventName<Detail<{ levels: unknown[] }>>,
    onQualityChange: 'kinora-quality-change' as EventName<Detail<{ id: number | 'auto'; auto: boolean }>>,
    onError: 'kinora-error' as EventName<Detail<{ code: string; message: string; recoverable: boolean }>>,
  },
});

export { KinoraPlayer };
