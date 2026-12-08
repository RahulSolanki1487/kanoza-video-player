import { LitElement, html, nothing, type PropertyValues, type TemplateResult } from 'lit';
import { customElement, property, query, state } from 'lit/decorators.js';
import { pickContrastColor } from './core/contrast.js';
import { formatBehindLive, formatQualityLabel, formatSpeed, formatTime } from './core/format.js';
import { PlaybackController } from './core/playback-controller.js';
import { shortcutFor } from './core/shortcuts.js';
import { collectStats, StatsReporter, type PlaybackStats } from './core/stats.js';
import { formatLabel } from './core/source.js';
import { resolveTheme } from './core/theme.js';
import { createDefaultRegistry } from './engines/default-registry.js';
import type { EngineRegistry } from './engines/engine-registry.js';
import { nextPosition, previousPosition } from './playlist/navigation.js';
import { pageWindow, rangeLabel, totalPages } from './playlist/pagination.js';
import { HttpProvider } from './playlist/http-provider.js';
import { StaticProvider } from './playlist/static-provider.js';
import { ExpiryScheduler } from './core/refresh-scheduler.js';
import type {
  AbrOptions, PlaylistItem, PlaylistPage, PlaylistProvider, PlayerError, QualityLevel, ThemeMode, VideoSource,
} from './types.js';
import * as icons from './ui/icons.js';
import { ensureStyles } from './ui/styles.js';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
type MenuName = 'quality' | 'speed' | 'captions' | 'settings' | null;

/**
 * `<kanoza-player>`: adaptive video player with a playlist. Renders in light DOM so the host's
 * Bootstrap theme applies.
 */
@customElement('kanoza-player')
export class KanozaPlayer extends LitElement {
  @property() src = '';
  @property({ attribute: false }) source?: VideoSource;
  @property({ attribute: false }) items?: PlaylistItem[];
  @property({ attribute: false }) provider?: PlaylistProvider;
  /** Folder to list through the backend (`provider-url`, default `/api/videos`). */
  @property() folder = '';
  @property({ attribute: 'provider-url' }) providerUrl = '/api/videos';
  @property({ attribute: 'page-size', type: Number }) pageSize = 10;
  @property({ attribute: 'hide-thumbnails', type: Boolean }) hideThumbnails = false;
  @property() theme?: ThemeMode;
  @property() heading = '';
  @property({ type: Boolean }) autoplay = false;
  @property({ type: Boolean }) muted = false;
  @property({ attribute: 'autoplay-next', type: Boolean }) autoplayNext = false;
  @property({ attribute: 'prefer-native-hls', type: Boolean }) preferNativeHls = false;
  @property({ attribute: 'latency-mode' }) latencyMode: 'standard' | 'low' = 'standard';
  @property({ attribute: false }) abr: AbrOptions = { capToPlayerSize: true };
  @property({ attribute: 'with-credentials', type: Boolean }) withCredentials = false;
  /** Milliseconds between `kanoza-stats` events while playing. 0 turns them off. Values under 500 are raised to 500. */
  @property({ attribute: 'stats-interval', type: Number }) statsInterval = 5000;
  @property({ attribute: false }) requestHeaders?: (url: string) => Record<string, string>;
  /** Engine registry; override to add or replace engines. */
  @property({ attribute: false }) registry: EngineRegistry = createDefaultRegistry();

  @state() private page: PlaylistPage | null = null;
  @state() private search = '';
  @state() private activeId: string | null = null;
  @state() private current: VideoSource | null = null;
  @state() private playing = false;
  @state() private started = false;
  @state() private buffering = false;
  @state() private time = 0;
  @state() private duration = NaN;
  @state() private bufferedEnd = 0;
  @state() private volume = 1;
  @state() private isMuted = false;
  @state() private levels: QualityLevel[] = [];
  @state() private levelId = -1;
  @state() private auto = true;
  @state() private rate = 1;
  @state() private error: PlayerError | null = null;
  @state() private live = false;
  @state() private behindLive = 0;
  @state() private menu: MenuName = null;
  @state() private tracks: { index: number; label: string }[] = [];
  @state() private trackIndex = -1;
  @state() private refreshing: { resumeAt: number } | null = null;
  @state() private reconnecting = false;
  @state() private streamEnded = false;
  @state() private pip = false;

  @query('video') private video!: HTMLVideoElement;

  private controller?: PlaybackController;
  private loadToken = 0;
  private retryCount = 0;
  private pendingSelect: number | null = null;
  private readonly expiry = new ExpiryScheduler();
  private httpProvider?: { key: string; provider: HttpProvider };

  protected override createRenderRoot(): HTMLElement { return this; }

  override connectedCallback(): void {
    super.connectedCallback();
    ensureStyles(this.ownerDocument);
  }

  protected override firstUpdated(): void {
    this.video.textTracks.addEventListener?.('addtrack', () => this.syncTracks());
    this.video.addEventListener('enterpictureinpicture', () => { this.pip = true; });
    this.video.addEventListener('leavepictureinpicture', () => { this.pip = false; });
  }

  override disconnectedCallback(): void {
    this.stats.stop();
    this.expiry.cancel();
    this.controller?.unload();
    super.disconnectedCallback();
  }

  // ───────── public API ─────────

  /** A snapshot of bandwidth, bitrate, buffer and dropped frames: what the `kanoza-stats` event carries. */
  getStats(): PlaybackStats {
    const engine = this.controller?.current ?? null;
    return collectStats({
      engine: engine?.name ?? 'none',
      video: this.video,
      live: this.live,
      engineStats: engine?.getStats?.(),
      level: this.levels.find((l) => l.id === this.levelId) ?? null,
    });
  }

  play(): Promise<void> { return this.video.play(); }
  pause(): void { this.video.pause(); }
  seek(t: number): void { this.video.currentTime = t; }
  seekToLive(): void { this.controller?.current?.seekToLiveEdge(); }
  getQualities(): QualityLevel[] { return this.levels; }
  setQuality(id: number | 'auto'): void {
    this.controller?.current?.setLevel(id);
    this.auto = id === 'auto';
    if (id !== 'auto') this.levelId = id;
    this.emit('kanoza-quality-change', { id, auto: this.auto });
  }
  async load(source: VideoSource): Promise<void> { await this.loadSource(source); }
  next(): void { void this.step(nextPosition(this.position(), this.page?.items.length ?? 0, this.pages())); }
  previous(): void { void this.step(previousPosition(this.position())); }
  selectIndex(i: number): void {
    const item = this.page?.items[i];
    if (item) this.select(item);
  }
  async goToPage(n: number): Promise<void> {
    await this.fetchPage(n);
    this.emit('kanoza-page-change', { page: this.page?.page ?? n });
  }
  async refresh(): Promise<void> { await this.fetchPage(this.page?.page ?? 1); }
  /** Re-reads accent colour so the text on it stays readable after a theme change. */
  refreshTheme(): void {
    const accent = getComputedStyle(this).getPropertyValue('--_accent').trim()
      || getComputedStyle(this).getPropertyValue('--bs-primary').trim();
    this.style.setProperty('--_kanoza-on-accent', pickContrastColor(accent || '#0d6efd'));
    const site = this.ownerDocument.documentElement.getAttribute('data-bs-theme');
    const resolved = resolveTheme(this.theme, site, matchMedia?.('(prefers-color-scheme: dark)').matches ?? false);
    if (resolved) this.setAttribute('data-bs-theme', resolved);
    else this.removeAttribute('data-bs-theme');
  }

  // ───────── lifecycle ─────────

  protected override willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('items') || changed.has('provider') || changed.has('pageSize') || changed.has('folder') || changed.has('providerUrl')) {
      this.activeId = null;
      void this.fetchPage(1, true);
    }
    if ((changed.has('src') || changed.has('source')) && !this.hasPlaylist()) {
      const s = this.source ?? (this.src ? { src: this.src } : null);
      if (s) void this.loadSource(s);
    }
  }

  protected override updated(changed: PropertyValues<this>): void {
    if (changed.has('theme') || !this.hasUpdated) this.refreshTheme();
    if (changed.has('muted') && this.video) this.video.muted = this.muted;
  }

  // ───────── playlist ─────────

  private activeProvider(): PlaylistProvider | null {
    if (this.provider) return this.provider;
    if (this.items) return new StaticProvider(this.items);
    if (this.folder) {
      const key = `${this.providerUrl}|${this.folder}|${this.withCredentials}`;
      if (this.httpProvider?.key !== key) {
        this.httpProvider = { key, provider: new HttpProvider({ url: this.providerUrl, folder: this.folder, withCredentials: this.withCredentials, headers: () => this.requestHeaders?.(this.providerUrl) ?? {} }) };
      }
      return this.httpProvider.provider;
    }
    return null;
  }
  private hasPlaylist(): boolean { return Boolean(this.provider || this.items || this.folder); }
  /** Known page count; when the backend gives no total, one more page if `hasMore`. */
  private pages(): number {
    const p = this.page;
    if (!p) return 1;
    if (p.totalCount !== undefined) return totalPages(p.totalCount, p.pageSize);
    return p.hasMore ? p.page + 1 : p.page;
  }
  private position() {
    const index = Math.max(0, this.page?.items.findIndex((i) => i.id === this.activeId) ?? 0);
    return { page: this.page?.page ?? 1, index };
  }

  private async fetchPage(n: number, selectFirst = false): Promise<void> {
    const provider = this.activeProvider();
    if (!provider) return;
    const token = ++this.loadToken;
    try {
      const page = await provider.list({ page: n, pageSize: this.pageSize, search: this.search || undefined });
      if (token !== this.loadToken) return;
      this.page = page;
      if (this.pendingSelect !== null) {
        const i = this.pendingSelect === -1 ? page.items.length - 1 : this.pendingSelect;
        this.pendingSelect = null;
        const item = page.items[i];
        if (item) this.select(item);
      } else if (selectFirst && page.items[0]) {
        this.select(page.items[0], false);
      }
    } catch {
      if (token === this.loadToken) this.error = { code: 'NETWORK_ERROR', message: 'Could not load the playlist.', recoverable: true };
    }
  }

  private async step(pos: { page: number; index: number } | null): Promise<void> {
    if (!pos) return;
    if (pos.page !== (this.page?.page ?? 1)) {
      this.pendingSelect = pos.index;
      await this.goToPage(pos.page);
    } else {
      this.selectIndex(pos.index);
    }
  }

  private select(item: PlaylistItem, userInitiated = true): void {
    this.activeId = item.id;
    if (userInitiated) this.emit('kanoza-select', { item });
    void this.loadSource(item, userInitiated || this.autoplay);
  }

  // ───────── playback ─────────

  private async loadSource(
    source: VideoSource,
    autoStart = this.autoplay,
    opts: { resumeAt?: number; keepRetries?: boolean } = {},
  ): Promise<void> {
    if (!this.video) await this.updateComplete;
    this.expiry.cancel();
    this.stopStats(false);
    this.controller ??= new PlaybackController(this.video, this.registry);
    this.current = source;
    this.error = null;
    this.reconnecting = false;
    this.streamEnded = false;
    this.levels = [];
    this.levelId = -1;
    this.auto = true;
    this.live = source.live ?? false;
    this.time = opts.resumeAt ?? 0;
    this.duration = source.durationSec ?? NaN;
    this.started = opts.resumeAt !== undefined;
    if (!opts.keepRetries) this.retryCount = 0;
    if (opts.resumeAt === undefined) this.emit('kanoza-source-change', { source });
    this.video.poster = source.poster ?? '';
    this.applySourceTracks(source);
    if (opts.resumeAt) {
      const at = opts.resumeAt;
      this.video.addEventListener('loadedmetadata', () => { this.video.currentTime = at; }, { once: true });
    }
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    await this.controller.load(
      source,
      { abr: this.abr, dataSaver: saveData, withCredentials: this.withCredentials, requestHeaders: this.requestHeaders, latencyMode: this.latencyMode },
      {
        onLevels: (levels) => { this.levels = levels; this.emit('kanoza-levels', { levels }); this.emit('kanoza-ready', { source }); },
        onLevelChange: (id) => { this.levelId = id; this.emit('kanoza-quality-change', { id, auto: this.auto }); },
        onError: (e) => this.fail(e),
        onReconnecting: (on) => { this.reconnecting = on; },
        onRejected: (e) => this.fail(e),
      },
    );
    if (!this.error) this.scheduleRefresh(source);
    if (!this.error && (autoStart || this.autoplay)) void this.video.play().catch(() => { /* autoplay blocked: user presses play */ });
    if (!this.error && source.type !== 'hls' && !/\.m3u8(\?|$)/i.test(source.src)) this.emit('kanoza-ready', { source });
  }

  private fail(error: PlayerError): void {
    this.error = error;
    this.buffering = false;
    this.stopStats(false);
    this.emit('kanoza-error', { code: error.code, message: error.message, recoverable: error.recoverable });
  }

  private retry(): void {
    if (!this.current) return;
    this.retryCount += 1;
    const expired = this.current.expiresAt && this.current.expiresAt <= Date.now();
    if (expired && this.provider?.refresh) void this.renewAccess(true);
    else void this.loadSource(this.current, true, { keepRetries: true, resumeAt: this.time > 0 ? this.time : undefined });
  }

  /** Renews a signed link shortly before it expires. */
  private scheduleRefresh(source: VideoSource): void {
    const provider = this.activeProvider();
    if (!source.expiresAt || !provider?.refresh) return;
    this.expiry.schedule(source.expiresAt, () => { void this.renewAccess(false); });
  }

  /** Fetches a fresh URL and resumes at the same time ("Refreshing access…"). */
  private async renewAccess(userInitiated: boolean): Promise<void> {
    const provider = this.activeProvider();
    const current = this.current as PlaylistItem | null;
    if (!provider?.refresh || !current?.id) return;
    const resumeAt = this.video.currentTime;
    const wasPlaying = !this.video.paused || userInitiated;
    this.refreshing = { resumeAt };
    try {
      const fresh = await provider.refresh(current);
      if (this.current !== current) return; // the viewer moved on
      if (this.page) this.page = { ...this.page, items: this.page.items.map((i) => (i.id === fresh.id ? fresh : i)) };
      this.refreshing = null;
      await this.loadSource(fresh, wasPlaying, { resumeAt, keepRetries: true });
    } catch {
      this.refreshing = null;
      this.fail({ code: 'NETWORK_ERROR', message: 'Could not renew access to this video.', recoverable: true });
    }
  }

  private onVideoEvent = {
    play: () => { this.playing = true; this.started = true; this.emit('kanoza-play'); this.startStats(); },
    pause: () => { this.playing = false; this.emit('kanoza-pause'); this.stopStats(true); },
    ended: () => {
      this.playing = false;
      if (this.live) this.streamEnded = true;
      this.stopStats(false);
      this.emit('kanoza-ended');
      if (this.autoplayNext) this.next();
    },
    waiting: () => { this.buffering = true; },
    playing: () => { this.buffering = false; this.reconnecting = false; },
    canplay: () => { this.buffering = false; },
    loadedmetadata: () => { this.syncTracks(); },
    durationchange: () => {
      this.duration = this.video.duration;
      if (this.video.duration === Infinity) this.live = true;
    },
    volumechange: () => { this.volume = this.video.volume; this.isMuted = this.video.muted; },
    ratechange: () => { this.rate = this.video.playbackRate; },
    progress: () => this.syncBuffered(),
    timeupdate: () => {
      this.time = this.video.currentTime;
      this.syncBuffered();
      this.live = this.live || (this.controller?.current?.isLive() ?? false);
      if (this.live) {
        const s = this.video.seekable;
        this.behindLive = s.length ? Math.max(0, s.end(s.length - 1) - this.video.currentTime) : 0;
      }
    },
  };

  private syncBuffered(): void {
    const b = this.video.buffered;
    this.bufferedEnd = b.length ? b.end(b.length - 1) : 0;
  }

  /** Replaces the `<track>` children with the source's WebVTT captions. */
  private applySourceTracks(source: VideoSource): void {
    for (const t of Array.from(this.video.querySelectorAll('track[data-kanoza]'))) t.remove();
    this.tracks = [];
    this.trackIndex = -1;
    for (const t of source.tracks ?? []) {
      const el = this.ownerDocument.createElement('track');
      el.kind = 'captions';
      el.src = t.src;
      el.label = t.label;
      el.srclang = t.lang;
      el.default = Boolean(t.default);
      el.dataset.kanoza = '';
      this.video.append(el);
    }
    this.syncTracks();
  }

  private syncTracks(): void {
    const list = this.video.textTracks;
    const found: { index: number; label: string }[] = [];
    for (let i = 0; i < list.length; i++) {
      const t = list[i]!;
      if (t.kind === 'captions' || t.kind === 'subtitles') found.push({ index: i, label: t.label || t.language || `Track ${i + 1}` });
    }
    this.tracks = found;
    const showing = found.find((f) => list[f.index]!.mode === 'showing');
    this.trackIndex = showing ? showing.index : -1;
  }

  private setTrack(index: number): void {
    const list = this.video.textTracks;
    for (let i = 0; i < list.length; i++) list[i]!.mode = i === index ? 'showing' : 'disabled';
    this.trackIndex = index;
    this.menu = null;
  }

  private togglePlay(): void {
    if (this.video.paused) void this.video.play().catch(() => undefined);
    else this.video.pause();
  }

  private onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement;
    if (target.matches('input[type="text"], input[type="search"]')) return;
    if (target.matches('button') && (e.key === ' ' || e.key === 'Enter')) return;
    const action = shortcutFor(e.key, { ctrl: e.ctrlKey, alt: e.altKey, meta: e.metaKey });
    if (!action) return;
    if (target.matches('input[type="range"]') && (action.type === 'seek' || action.type === 'volume')) return;
    e.preventDefault();
    const v = this.video;
    switch (action.type) {
      case 'toggle-play': this.togglePlay(); break;
      case 'seek': v.currentTime = Math.max(0, v.currentTime + action.delta); break;
      case 'volume': v.volume = Math.min(1, Math.max(0, v.volume + action.delta)); break;
      case 'toggle-mute': v.muted = !v.muted; break;
      case 'fullscreen': this.toggleFullscreen(); break;
      case 'next': this.next(); break;
      case 'previous': this.previous(); break;
    }
  }

  private get pipSupported(): boolean {
    return Boolean(this.ownerDocument.pictureInPictureEnabled) && !this.video?.disablePictureInPicture;
  }

  private togglePip(): void {
    if (this.ownerDocument.pictureInPictureElement) void this.ownerDocument.exitPictureInPicture();
    else void this.video.requestPictureInPicture?.().catch(() => undefined);
  }

  private toggleFullscreen(): void {
    const stage = this.querySelector('.kanoza-stage') as HTMLElement | null;
    if (this.ownerDocument.fullscreenElement) void this.ownerDocument.exitFullscreen();
    else void stage?.requestFullscreen?.();
  }

  private readonly stats = new StatsReporter();

  /** Starts the periodic `kanoza-stats` event while the video plays. */
  private startStats(): void {
    const every = this.statsInterval > 0 ? Math.max(500, this.statsInterval) : 0;
    this.stats.start(every, () => this.emit('kanoza-stats', this.getStats()));
  }

  /** Stops the periodic event; `final` sends one last sample so the numbers at pause time are not lost. */
  private stopStats(final: boolean): void {
    const wasRunning = this.stats.active;
    this.stats.stop();
    if (final && wasRunning) this.emit('kanoza-stats', this.getStats());
  }

  private emit(name: string, detail?: unknown): void {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  // ───────── rendering ─────────

  protected override render(): TemplateResult {
    const hasList = this.hasPlaylist();
    return html`
      <div class="kanoza-root ${hasList ? 'has-playlist' : ''}" tabindex="0" @keydown=${this.onKey} @click=${this.closeMenuOnOutside}>
        <div class="kanoza-card kanoza-main">
          <div class="kanoza-stage">
            <video class="kanoza-video" playsinline preload="metadata" ?muted=${this.muted}
              @play=${this.onVideoEvent.play} @pause=${this.onVideoEvent.pause} @ended=${this.onVideoEvent.ended}
              @waiting=${this.onVideoEvent.waiting} @playing=${this.onVideoEvent.playing} @canplay=${this.onVideoEvent.canplay}
              @loadedmetadata=${this.onVideoEvent.loadedmetadata} @durationchange=${this.onVideoEvent.durationchange}
              @volumechange=${this.onVideoEvent.volumechange} @ratechange=${this.onVideoEvent.ratechange}
              @progress=${this.onVideoEvent.progress} @timeupdate=${this.onVideoEvent.timeupdate}
              @click=${this.togglePlay}></video>
            ${this.renderOverlay()}
          </div>
          ${this.renderControls()}
          ${this.renderMeta()}
        </div>
        ${hasList ? this.renderPlaylist() : nothing}
      </div>`;
  }

  private renderOverlay(): TemplateResult | typeof nothing {
    if (this.refreshing) {
      return html`<div class="kanoza-overlay" role="status"><div class="kanoza-spinner"></div><div>Refreshing access…</div><small>Resumes at ${formatTime(this.refreshing.resumeAt)}</small></div>`;
    }
    if (this.streamEnded && !this.error) {
      return html`<div class="kanoza-overlay"><div class="alert alert-secondary" role="status"><h3 class="h6 fw-bold">This stream has ended</h3><p class="mb-0">The broadcast is over.${this.hasPlaylist() ? ' Pick another stream from the list.' : ''}</p></div></div>`;
    }
    if (this.reconnecting && !this.error) {
      return html`<div class="kanoza-overlay" role="status"><div class="kanoza-spinner"></div><div>Reconnecting…</div><small>The signal dropped. Trying again.</small></div>`;
    }
    const e = this.error;
    if (e) {
      if (e.code === 'STREAM_ENDED') {
        return html`<div class="kanoza-overlay"><div class="alert alert-secondary" role="alert"><h3 class="h6 fw-bold">This stream has ended</h3><p>${e.message}</p><button class="btn btn-sm btn-outline-dark" @click=${this.retry}>Try again</button></div></div>`;
      }
      if (e.code === 'RTMP_NOT_SUPPORTED') {
        const [title, ...rest] = e.message.split('. ');
        return html`<div class="kanoza-overlay"><div class="alert alert-secondary" role="alert"><h3 class="h6 fw-bold">${title}</h3><p class="mb-0">${rest.join('. ')}</p></div></div>`;
      }
      if (e.code === 'NEEDS_CONVERSION' || e.code === 'UNSUPPORTED_FORMAT') {
        return html`<div class="kanoza-overlay"><div class="alert alert-warning" role="alert">
          <h3 class="h6 fw-bold">This video can't play in this browser</h3>
          <p>${e.message}</p>
          ${this.hasPlaylist() ? html`<button class="btn btn-sm btn-outline-dark" @click=${() => this.next()}>Play next video</button>` : nothing}
        </div></div>`;
      }
      return html`<div class="kanoza-overlay"><div class="alert alert-danger" role="alert">
        <h3 class="h6 fw-bold">Couldn't load this video</h3>
        <p>${e.message}${this.retryCount > 0 ? ` Retried ${this.retryCount} ${this.retryCount === 1 ? 'time' : 'times'}.` : ''}</p>
        ${e.recoverable ? html`<button class="btn btn-sm btn-danger" @click=${this.retry}>Try again</button>` : nothing}
      </div></div>`;
    }
    if (this.buffering && this.started) {
      return html`<div class="kanoza-overlay" role="status" aria-label="Buffering"><div class="kanoza-spinner"></div></div>`;
    }
    if (!this.started && this.current) {
      return html`<div class="kanoza-overlay"><button class="kanoza-bigplay" aria-label="Play" @click=${this.togglePlay}>${icons.iconPlay}</button></div>`;
    }
    return nothing;
  }

  private renderControls(): TemplateResult {
    const disabled = Boolean(this.error) || !this.current;
    const currentLevel = this.levels.find((l) => l.id === this.levelId);
    const hasList = this.hasPlaylist();
    const pct = Number.isFinite(this.duration) && this.duration > 0 ? (this.time / this.duration) * 100 : 0;
    const buf = Number.isFinite(this.duration) && this.duration > 0 ? (this.bufferedEnd / this.duration) * 100 : 0;
    const seekStyle = `background: linear-gradient(to right, var(--_accent) ${pct}%, var(--_border) ${pct}%, var(--_border) ${buf}%, var(--_surface) ${buf}%); height: .375rem; border-radius: .25rem;`;
    return html`
      <div class="kanoza-controls">
        ${this.live ? nothing : html`<input class="kanoza-seek form-range" type="range" min="0" max=${Number.isFinite(this.duration) ? this.duration : 0} step="0.1"
          .value=${String(this.time)} style=${seekStyle} aria-label="Seek" aria-valuetext=${`${formatTime(this.time)} of ${formatTime(this.duration)}`} ?disabled=${disabled}
          @input=${(e: Event) => { this.video.currentTime = Number((e.target as HTMLInputElement).value); }} />`}
        <div class="kanoza-row">
          ${hasList ? html`<button class="kanoza-btn kanoza-prev" aria-label="Previous video" @click=${() => this.previous()}>${icons.iconPrev}</button>` : nothing}
          <button class="kanoza-btn is-accent" aria-label=${this.playing ? 'Pause' : 'Play'} ?disabled=${disabled} @click=${this.togglePlay}>${this.playing ? icons.iconPause : icons.iconPlay}</button>
          ${hasList ? html`<button class="kanoza-btn" aria-label="Next video" @click=${() => this.next()}>${icons.iconNext}</button>` : nothing}
          <button class="kanoza-btn" aria-label=${this.isMuted || this.volume === 0 ? 'Unmute' : 'Mute'} @click=${() => { this.video.muted = !this.video.muted; }}>${this.isMuted || this.volume === 0 ? icons.iconMuted : icons.iconVolume}</button>
          <input class="kanoza-volume" type="range" min="0" max="1" step="0.05" aria-label="Volume" aria-valuetext=${`${Math.round((this.isMuted ? 0 : this.volume) * 100)}%`} .value=${String(this.isMuted ? 0 : this.volume)}
            @input=${(e: Event) => { const v = Number((e.target as HTMLInputElement).value); this.video.volume = v; this.video.muted = v === 0; }} />
          ${this.live
            ? html`<span class="kanoza-live ${this.behindLive >= 2 ? 'is-behind' : ''}"><span aria-hidden="true">●</span> LIVE</span>
                   <span class="kanoza-time">${formatBehindLive(this.behindLive)}</span>
                   ${this.behindLive >= 2 ? html`<button class="kanoza-btn is-live" @click=${() => this.seekToLive()}>Go live</button>` : nothing}`
            : html`<span class="kanoza-time">${formatTime(this.time)} / ${formatTime(this.duration)}</span>`}
          <span class="kanoza-spacer"></span>
          ${this.buffering && this.started ? html`<span class="kanoza-status">Buffering…</span>` : nothing}
          <div class="kanoza-desktop-only kanoza-row">
            ${this.levels.length > 1 ? this.renderMenu('quality', formatQualityLabel(this.auto, currentLevel?.height ?? 0), 'Quality', this.qualityEntries()) : nothing}
            ${this.renderMenu('speed', formatSpeed(this.rate), 'Playback speed', this.speedEntries())}
            ${this.tracks.length ? this.renderMenu('captions', 'CC', 'Captions', this.captionEntries()) : nothing}
          </div>
          <div class="kanoza-mobile-only kanoza-menu-wrap">${this.renderSettings()}</div>
          ${this.pipSupported ? html`<button class="kanoza-btn kanoza-desktop-only" aria-label=${this.pip ? 'Exit picture-in-picture' : 'Picture-in-picture'} @click=${this.togglePip}>${icons.iconPip}</button>` : nothing}
          <button class="kanoza-btn" aria-label="Fullscreen" @click=${this.toggleFullscreen}>${icons.iconFullscreen}</button>
        </div>
      </div>`;
  }

  private qualityEntries() {
    return [{ label: 'Auto', checked: this.auto, run: () => { this.setQuality('auto'); this.menu = null; } },
      ...this.levels.map((l) => ({ label: l.label, checked: !this.auto && l.id === this.levelId, run: () => { this.setQuality(l.id); this.menu = null; } }))];
  }
  private speedEntries() {
    return SPEEDS.map((r) => ({ label: formatSpeed(r), checked: r === this.rate, run: () => { this.video.playbackRate = r; this.menu = null; } }));
  }
  private captionEntries() {
    return [{ label: 'Off', checked: this.trackIndex === -1, run: () => this.setTrack(-1) },
      ...this.tracks.map((t) => ({ label: t.label, checked: this.trackIndex === t.index, run: () => this.setTrack(t.index) }))];
  }

  /** One button that holds quality, speed and captions (phones). */
  private renderSettings(): TemplateResult {
    const open = this.menu === 'settings';
    const group = (title: string, entries: { label: string; checked: boolean; run: () => void }[]) => html`<div role="group" aria-label=${title}><h6 aria-hidden="true">${title}</h6>
      ${entries.map((en) => html`<button role="menuitemradio" aria-checked=${en.checked} @click=${() => this.choose(en.run)}>${en.label}</button>`)}</div>`;
    return html`<button class="kanoza-btn" aria-label="Settings" aria-haspopup="menu" aria-expanded=${open}
        @click=${(e: Event) => { e.stopPropagation(); this.toggleMenu('settings'); }}>${icons.iconSettings}</button>
      ${open ? html`<div class="kanoza-menu kanoza-settings" role="menu" @keydown=${this.onMenuKey} @click=${(e: Event) => e.stopPropagation()}>
        ${this.levels.length > 1 ? group('Quality', this.qualityEntries()) : nothing}
        ${group('Speed', this.speedEntries())}
        ${this.tracks.length ? group('Captions', this.captionEntries()) : nothing}
      </div>` : nothing}`;
  }

  private renderMenu(name: Exclude<MenuName, null>, buttonLabel: string, aria: string, entries: { label: string; checked: boolean; run: () => void }[]): TemplateResult {
    const open = this.menu === name;
    return html`<div class="kanoza-menu-wrap">
      <button class="kanoza-btn" aria-label=${`${buttonLabel} ${aria.toLowerCase()}`} aria-haspopup="menu" aria-expanded=${open} @click=${(e: Event) => { e.stopPropagation(); this.toggleMenu(name); }}>${buttonLabel}</button>
      ${open ? html`<ul class="kanoza-menu" role="menu" @keydown=${this.onMenuKey}>${entries.map((en) => html`<li role="none"><button role="menuitemradio" aria-checked=${en.checked} @click=${() => this.choose(en.run)}>${en.label}</button></li>`)}</ul>` : nothing}
    </div>`;
  }

  private closeMenuOnOutside = (): void => { if (this.menu) this.menu = null; };

  /** Opens or closes a menu. Opening moves focus to the checked entry, so keyboard users land inside it. */
  private toggleMenu(name: Exclude<MenuName, null>): void {
    const opening = this.menu !== name;
    this.menu = opening ? name : null;
    if (opening) void this.updateComplete.then(() => (this.querySelector('.kanoza-menu [aria-checked="true"]') as HTMLElement | null)?.focus());
  }

  /** Runs a menu choice, then puts focus back on the button that opened the menu. */
  private choose(run: () => void): void {
    const opener = this.querySelector('[aria-haspopup="menu"][aria-expanded="true"]') as HTMLElement | null;
    run();
    this.menu = null;
    void this.updateComplete.then(() => opener?.focus());
  }

  /** Arrow keys, Home and End move between entries; Escape closes the menu and refocuses its button. */
  private onMenuKey = (e: KeyboardEvent): void => {
    const entries = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const at = entries.indexOf(e.target as HTMLElement);
    const move = (to: number): void => { e.preventDefault(); e.stopPropagation(); entries[(to + entries.length) % entries.length]?.focus(); };
    if (e.key === 'ArrowDown') move(at + 1);
    else if (e.key === 'ArrowUp') move(at - 1);
    else if (e.key === 'Home') move(0);
    else if (e.key === 'End') move(entries.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.choose(() => undefined); }
  };

  private renderMeta(): TemplateResult | typeof nothing {
    const s = this.current;
    if (!s) return nothing;
    const parts = [s.src.split('?')[0], formatLabel(s) + (s.type === 'hls' || /\.m3u8/i.test(s.src) ? ' adaptive' : ''), s.durationSec ? formatTime(s.durationSec) : '']
      .filter(Boolean);
    const atEdge = this.live && this.behindLive < 2 && this.started && !this.streamEnded;
    const text = this.live ? `Live ${formatLabel(s)}` : parts.join(' · ');
    return html`<div class="kanoza-meta d-flex justify-content-between align-items-start gap-2">
      <div><h2>${s.title ?? s.src.split('?')[0]!.split('/').pop()}</h2><p>${text}</p></div>
      ${atEdge ? html`<span class="badge text-bg-success">At live edge</span>` : nothing}
    </div>`;
  }

  private renderPlaylist(): TemplateResult {
    const page = this.page;
    const known = page?.totalCount !== undefined;
    const total = page?.totalCount ?? page?.items.length ?? 0;
    const pageCount = this.pages();
    const empty = !page || page.items.length === 0;
    return html`
      <div class="kanoza-card kanoza-playlist">
        <div class="kanoza-playlist-head">
          <div class="d-flex justify-content-between align-items-baseline">
            <h3>${this.heading || 'Playlist'}</h3><span class="kanoza-count">${total}${!known && page?.hasMore ? '+' : ''} ${total === 1 && known ? 'video' : 'videos'}</span>
          </div>
          <input class="form-control form-control-sm mt-2" type="search" placeholder="Search this folder" aria-label="Search this folder"
            .value=${this.search} @input=${(e: Event) => { this.search = (e.target as HTMLInputElement).value; void this.fetchPage(1); }} />
        </div>
        ${empty ? html`<div class="kanoza-empty">${icons.iconFolder}<h4 class="h6 mt-2 text-body">No videos in this folder</h4>
            <p class="mb-2">${this.search ? 'Nothing matches your search.' : 'Files you add will show here.'}</p>
            <button class="btn btn-sm btn-outline-primary" @click=${() => this.refresh()}>Refresh</button></div>`
          : html`<ul class="kanoza-list">${page!.items.map((item, i) => this.renderItem(item, i))}</ul>`}
        ${empty ? nothing : html`<div class="kanoza-playlist-foot">
          <span class="kanoza-count">${known ? rangeLabel(page!.page, page!.pageSize, total) : `Page ${page!.page}`}</span>
          <nav aria-label="Playlist pages"><ul class="pagination pagination-sm mb-0">
            <li class="page-item ${page!.page <= 1 ? 'disabled' : ''}"><button class="page-link" aria-label="Previous page" @click=${() => this.goToPage(page!.page - 1)}>‹</button></li>
            ${(known ? pageWindow(page!.page, pageCount) : []).map((n) => n === null
              ? html`<li class="page-item disabled"><span class="page-link">…</span></li>`
              : html`<li class="page-item ${n === page!.page ? 'active' : ''}"><button class="page-link" aria-label="Page ${n}" aria-current=${n === page!.page ? 'page' : 'false'} @click=${() => this.goToPage(n)}>${n}</button></li>`)}
            <li class="page-item ${page!.page >= pageCount ? 'disabled' : ''}"><button class="page-link" aria-label="Next page" @click=${() => this.goToPage(page!.page + 1)}>›</button></li>
          </ul></nav></div>`}
      </div>`;
  }

  private renderItem(item: PlaylistItem, i: number): TemplateResult {
    const active = item.id === this.activeId;
    const needsConversion = item.playable === false;
    const label = item.format ?? formatLabel(item);
    const dur = item.durationSec ? formatTime(item.durationSec) : '';
    const status = item.status;
    const sub = item.statusNote
      ?? (status === 'live' && active ? 'Now watching'
        : active ? `Now playing · ${label}`
        : `${label}${item.type === 'hls' || /\.m3u8/i.test(item.src) ? ' · Adaptive' : ''}`);
    return html`<li><button class="kanoza-item ${active ? 'is-active' : ''}" aria-current=${active ? 'true' : 'false'} @click=${() => this.selectIndex(i)}>
      ${this.hideThumbnails ? nothing : html`<span class="kanoza-thumb">${item.poster ? html`<img src=${item.poster} alt="" loading="lazy" />` : nothing}${dur ? html`<span class="kanoza-dur">${dur}</span>` : nothing}</span>`}
      <span class="kanoza-item-body"><div class="kanoza-item-title">${item.title ?? item.id}</div><div class="kanoza-item-sub">${sub}</div></span>
      ${needsConversion ? html`<span class="badge text-bg-warning">Needs conversion</span>` : nothing}
      ${status === 'live' ? html`<span class="badge text-bg-danger">LIVE</span>` : nothing}
      ${status === 'reconnecting' ? html`<span class="badge text-bg-warning"><span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>Reconnecting</span>` : nothing}
      ${status === 'ended' ? html`<span class="badge text-bg-secondary">Ended</span>` : nothing}
      ${this.hideThumbnails && dur ? html`<span class="kanoza-dur">${dur}</span>` : nothing}
    </button></li>`;
  }
}

declare global {
  interface HTMLElementTagNameMap { 'kanoza-player': KanozaPlayer }
}
