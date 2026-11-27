import {
  KinoraPlayer as KinoraPlayerElement,
  type AbrOptions, type PlaylistItem, type PlaylistProvider, type QualityLevel, type ThemeMode, type VideoSource,
} from '@kinora/player';
// Registers <kinora-player>; the bundler must keep this side-effect import.
import '@kinora/player/define';
import { defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';

export type {
  AbrOptions, PlaylistItem, PlaylistPage, PlaylistProvider, PlayerError, QualityLevel, ThemeMode, VideoSource,
} from '@kinora/player';
export { StaticProvider, HttpProvider } from '@kinora/player';

/** Element event name → Vue emit name. */
const EVENTS = {
  'kinora-ready': 'ready',
  'kinora-play': 'play',
  'kinora-pause': 'pause',
  'kinora-ended': 'ended',
  'kinora-source-change': 'sourceChange',
  'kinora-select': 'select',
  'kinora-page-change': 'pageChange',
  'kinora-levels': 'levels',
  'kinora-quality-change': 'qualityChange',
  'kinora-error': 'error',
} as const;

const PROP_KEYS = [
  'src', 'source', 'items', 'provider', 'folder', 'providerUrl', 'pageSize', 'hideThumbnails', 'theme', 'heading',
  'autoplay', 'muted', 'autoplayNext', 'preferNativeHls', 'latencyMode', 'abr', 'withCredentials', 'requestHeaders',
] as const;

/**
 * `<KinoraPlayer>` for Vue 3. Props mirror the element's properties; events are emitted in camelCase
 * (`@select`, `@error`...); `v-model:page` follows the playlist page.
 */
export const KinoraPlayer = defineComponent({
  name: 'KinoraPlayer',
  props: {
    src: String,
    source: Object as PropType<VideoSource>,
    items: Array as PropType<PlaylistItem[]>,
    provider: Object as PropType<PlaylistProvider>,
    folder: String,
    providerUrl: String,
    pageSize: Number,
    hideThumbnails: { type: Boolean, default: undefined },
    theme: String as PropType<ThemeMode>,
    heading: String,
    autoplay: { type: Boolean, default: undefined },
    muted: { type: Boolean, default: undefined },
    autoplayNext: { type: Boolean, default: undefined },
    preferNativeHls: { type: Boolean, default: undefined },
    latencyMode: String as PropType<'standard' | 'low'>,
    abr: Object as PropType<AbrOptions>,
    withCredentials: { type: Boolean, default: undefined },
    requestHeaders: Function as PropType<(url: string) => Record<string, string>>,
    /** Current playlist page (`v-model:page`). */
    page: Number,
  },
  emits: {
    ready: (_e: CustomEvent) => true,
    play: (_e: CustomEvent) => true,
    pause: (_e: CustomEvent) => true,
    ended: (_e: CustomEvent) => true,
    sourceChange: (_e: CustomEvent) => true,
    select: (_e: CustomEvent) => true,
    pageChange: (_e: CustomEvent) => true,
    levels: (_e: CustomEvent) => true,
    qualityChange: (_e: CustomEvent) => true,
    error: (_e: CustomEvent) => true,
    'update:page': (_page: number) => true,
  },
  setup(props, { emit, expose }) {
    const el = ref<KinoraPlayerElement | null>(null);
    const listeners: [string, EventListener][] = [];

    const applyProps = () => {
      const target = el.value;
      if (!target) return;
      for (const key of PROP_KEYS) {
        const value = props[key];
        if (value !== undefined) (target as unknown as Record<string, unknown>)[key] = value;
      }
    };

    onMounted(() => {
      applyProps();
      for (const [name, emitName] of Object.entries(EVENTS)) {
        const fn: EventListener = (e) => {
          (emit as unknown as (n: string, e: Event) => void)(emitName, e);
          if (name === 'kinora-page-change') emit('update:page', (e as CustomEvent<{ page: number }>).detail.page);
        };
        el.value!.addEventListener(name, fn);
        listeners.push([name, fn]);
      }
    });
    onBeforeUnmount(() => {
      for (const [name, fn] of listeners) el.value?.removeEventListener(name, fn);
    });

    watch(() => PROP_KEYS.map((k) => props[k]), applyProps);
    watch(() => props.page, (page) => {
      if (page !== undefined && el.value) void el.value.goToPage(page);
    });

    expose({
      play: () => el.value?.play(),
      pause: () => el.value?.pause(),
      seek: (t: number) => el.value?.seek(t),
      seekToLive: () => el.value?.seekToLive(),
      next: () => el.value?.next(),
      previous: () => el.value?.previous(),
      selectIndex: (i: number) => el.value?.selectIndex(i),
      goToPage: (n: number) => el.value?.goToPage(n),
      refresh: () => el.value?.refresh(),
      load: (s: VideoSource) => el.value?.load(s),
      setQuality: (id: number | 'auto') => el.value?.setQuality(id),
      getQualities: (): QualityLevel[] => el.value?.getQualities() ?? [],
    });

    return () => h('kinora-player', { ref: el });
  },
});
