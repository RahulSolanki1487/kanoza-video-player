import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy,
  Output, PLATFORM_ID, SimpleChanges, AfterViewInit, inject,
} from '@angular/core';
import type {
  AbrOptions, KanozaPlayer, PlaylistItem, PlaylistProvider, QualityLevel, ThemeMode, VideoSource,
} from '@kanoza/player';
// Registers <kanoza-player>; the bundler must keep this side-effect import.
import '@kanoza/player/define';

/** Element event name → the Output that re-emits it. */
const EVENT_MAP: Record<string, keyof KanozaPlayerComponent> = {
  'kanoza-ready': 'kanozaReady',
  'kanoza-play': 'kanozaPlay',
  'kanoza-pause': 'kanozaPause',
  'kanoza-ended': 'kanozaEnded',
  'kanoza-source-change': 'kanozaSourceChange',
  'kanoza-select': 'kanozaSelect',
  'kanoza-page-change': 'kanozaPageChange',
  'kanoza-levels': 'kanozaLevels',
  'kanoza-quality-change': 'kanozaQualityChange',
  'kanoza-stats': 'kanozaStats',
  'kanoza-error': 'kanozaError',
};

const PROPS = [
  'src', 'source', 'items', 'provider', 'folder', 'providerUrl', 'pageSize', 'hideThumbnails', 'theme', 'heading',
  'autoplay', 'muted', 'autoplayNext', 'preferNativeHls', 'latencyMode', 'abr', 'withCredentials', 'requestHeaders', 'statsInterval',
] as const;

/**
 * Standalone wrapper for `<kanoza-player>`. The element is created and driven outside Angular's zone, so
 * playback and engine work never trigger change detection; only events you subscribe to re-enter the zone.
 * Use `[(page)]` for two-way paging.
 */
@Component({
  selector: 'kanoza-video',
  standalone: true,
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [':host { display: block; }'],
})
export class KanozaPlayerComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() src?: string;
  @Input() source?: VideoSource;
  @Input() items?: PlaylistItem[];
  @Input() provider?: PlaylistProvider;
  @Input() folder?: string;
  @Input() providerUrl?: string;
  @Input() pageSize?: number;
  @Input() hideThumbnails?: boolean;
  @Input() theme?: ThemeMode;
  @Input() heading?: string;
  @Input() autoplay?: boolean;
  @Input() muted?: boolean;
  @Input() autoplayNext?: boolean;
  @Input() preferNativeHls?: boolean;
  @Input() latencyMode?: 'standard' | 'low';
  /** Milliseconds between `kanozaStats` events while playing; 0 turns them off. */
  @Input() statsInterval?: number;
  @Input() abr?: AbrOptions;
  @Input() withCredentials?: boolean;
  @Input() requestHeaders?: (url: string) => Record<string, string>;
  /** Current playlist page; pair with `(pageChange)` for `[(page)]`. */
  @Input() page?: number;

  @Output() readonly kanozaReady = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaPlay = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaPause = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaEnded = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaSourceChange = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaSelect = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaPageChange = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaLevels = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaQualityChange = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaStats = new EventEmitter<CustomEvent>();
  @Output() readonly kanozaError = new EventEmitter<CustomEvent>();
  /** Emits the new page number (the output half of `[(page)]`). */
  @Output() readonly pageChange = new EventEmitter<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly zone = inject(NgZone);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private element: KanozaPlayer | null = null;
  private readonly cleanups: (() => void)[] = [];

  ngAfterViewInit(): void {
    if (!this.isBrowser) return; // SSR: the element registers and renders only in the browser
    this.zone.runOutsideAngular(() => {
      const el = document.createElement('kanoza-player') as KanozaPlayer;
      this.element = el;
      this.apply(PROPS);
      for (const [name, output] of Object.entries(EVENT_MAP)) {
        const listener = (e: Event) => {
          this.zone.run(() => {
            (this[output] as EventEmitter<CustomEvent>).emit(e as CustomEvent);
            if (name === 'kanoza-page-change') this.pageChange.emit((e as CustomEvent<{ page: number }>).detail.page);
          });
        };
        el.addEventListener(name, listener);
        this.cleanups.push(() => el.removeEventListener(name, listener));
      }
      this.host.nativeElement.appendChild(el);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    const el = this.element;
    if (!el) return;
    this.zone.runOutsideAngular(() => {
      this.apply(PROPS.filter((k) => k in changes));
      if (changes['page'] && this.page !== undefined) void el.goToPage(this.page);
    });
  }

  ngOnDestroy(): void {
    for (const c of this.cleanups) c();
    this.element?.remove();
    this.element = null;
  }

  private apply(keys: readonly (typeof PROPS)[number][]): void {
    const el = this.element as unknown as Record<string, unknown> | null;
    if (!el) return;
    for (const key of keys) {
      const value = this[key];
      if (value !== undefined) el[key] = value;
    }
  }

  // Imperative API
  play(): Promise<void> | undefined { return this.element?.play(); }
  pause(): void { this.element?.pause(); }
  seek(t: number): void { this.element?.seek(t); }
  seekToLive(): void { this.element?.seekToLive(); }
  next(): void { this.element?.next(); }
  previous(): void { this.element?.previous(); }
  selectIndex(i: number): void { this.element?.selectIndex(i); }
  goToPage(n: number): Promise<void> | undefined { return this.element?.goToPage(n); }
  refresh(): Promise<void> | undefined { return this.element?.refresh(); }
  load(s: VideoSource): Promise<void> | undefined { return this.element?.load(s); }
  setQuality(id: number | 'auto'): void { this.element?.setQuality(id); }
  getQualities(): QualityLevel[] { return this.element?.getQualities() ?? []; }
}
