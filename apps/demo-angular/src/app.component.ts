import { Component, computed, signal } from '@angular/core';
import { KanozaPlayerComponent, type PlaylistItem } from '@kanoza/angular-video-player';
import { API_URL, FOLDER, liveItems, vodItems } from './demo-data';

type Mode = 'static' | 'live' | 'folder';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [KanozaPlayerComponent],
  template: `
    <div class="container py-4" [attr.data-bs-theme]="theme() === 'auto' ? null : theme()">
      <div class="d-flex gap-3 align-items-center mb-3 flex-wrap">
        <h1 class="h4 mb-0 me-auto">Kanoza demo (Angular)</h1>
        <select class="form-select form-select-sm w-auto" aria-label="Playlist source" [value]="mode()" (change)="mode.set($any($event.target).value)">
          <option value="static">Local array</option><option value="live">Live streams</option><option value="folder">Folder (API)</option>
        </select>
        <select class="form-select form-select-sm w-auto" aria-label="Theme" [value]="theme()" (change)="theme.set($any($event.target).value)">
          <option value="light">Light</option><option value="dark">Dark</option><option value="auto">Auto</option>
        </select>
        <div class="form-check mb-0">
          <input id="thumbs" class="form-check-input" type="checkbox" [checked]="thumbs()" (change)="thumbs.set($any($event.target).checked)" />
          <label class="form-check-label" for="thumbs">Thumbnails</label>
        </div>
      </div>
      @for (m of [mode()]; track m) {
        <kanoza-video
          [items]="m === 'folder' ? undefined : items()"
          [folder]="m === 'folder' ? folder : undefined"
          [providerUrl]="m === 'folder' ? apiUrl : undefined"
          [heading]="heading()"
          [theme]="theme()"
          [hideThumbnails]="!thumbs()"
          [autoplayNext]="true"
          [(page)]="page"
          (kanozaSelect)="last.set('select: ' + title($event))"
          (kanozaError)="last.set('error: ' + $event.detail.code)"
        />
      }
      <p class="text-body-secondary small mt-3 mb-0">Last event: {{ last() || '–' }} · page {{ page() }}</p>
    </div>
  `,
})
export class AppComponent {
  readonly folder = FOLDER;
  readonly apiUrl = API_URL;
  readonly mode = signal<Mode>('static');
  readonly theme = signal<'light' | 'dark' | 'auto'>('light');
  readonly thumbs = signal(true);
  readonly page = signal(1);
  readonly last = signal('');
  readonly items = computed(() => (this.mode() === 'live' ? liveItems : vodItems));
  readonly heading = computed(() => (this.mode() === 'folder' ? 'Onboarding videos' : this.mode() === 'live' ? 'Live streams' : 'Demo videos'));

  title(e: CustomEvent): string {
    return (e.detail.item as PlaylistItem).title ?? '';
  }
}
