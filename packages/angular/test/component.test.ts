import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KinoraPlayerComponent } from '../src/kinora-player.component';

const items = Array.from({ length: 24 }, (_, i) => ({ id: `v${i + 1}`, title: `Video ${i + 1}`, src: `https://x/v${i + 1}.mp4` }));
const tick = () => new Promise((r) => setTimeout(r, 20));

function create(inputs: Record<string, unknown>) {
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  const fixture = TestBed.createComponent(KinoraPlayerComponent);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  document.body.append(fixture.nativeElement);
  return fixture;
}
const player = (f: ReturnType<typeof create>) => f.nativeElement.querySelector('kinora-player') as HTMLElement & Record<string, unknown>;
afterEach(() => { TestBed.resetTestingModule(); document.body.innerHTML = ''; });

describe('@kinora/angular', () => {
  it('creates <kinora-player> in the browser and passes inputs as properties', async () => {
    const f = create({ items, heading: 'My videos', theme: 'dark', hideThumbnails: true });
    const el = player(f);
    expect(el).not.toBeNull();
    expect(el.heading).toBe('My videos');
    expect(el.theme).toBe('dark');
    expect(el.hideThumbnails).toBe(true);
    await tick();
    expect(el.querySelectorAll('.kinora-item')).toHaveLength(10);
  });

  it('leaves element defaults when an input is not set', () => {
    const el = player(create({ items }));
    expect(el.pageSize).toBe(10);
    expect(el.hideThumbnails).toBe(false);
  });

  it('updates the element when an input changes', () => {
    const f = create({ items, heading: 'A' });
    f.componentRef.setInput('heading', 'B');
    f.detectChanges();
    expect(player(f).heading).toBe('B');
  });

  it('re-emits element events as outputs', async () => {
    const f = create({ items });
    const picked: string[] = [];
    f.componentInstance.kinoraSelect.subscribe((e) => picked.push(e.detail.item.id));
    await tick();
    (player(f).querySelectorAll('.kinora-item')[1] as HTMLButtonElement).click();
    expect(picked).toEqual(['v2']);
  });

  it('[(page)] output: pageChange emits when the viewer changes page', async () => {
    const f = create({ items, page: 1 });
    const pages: number[] = [];
    f.componentInstance.pageChange.subscribe((p) => pages.push(p));
    await tick();
    (player(f).querySelector('[aria-label="Next page"]') as HTMLButtonElement).click();
    await tick();
    expect(pages.at(-1)).toBe(2);
  });

  it('[(page)] input: setting page goes to that page', async () => {
    const f = create({ items, page: 1 });
    await tick();
    f.componentRef.setInput('page', 3);
    f.detectChanges();
    await tick();
    const el = player(f);
    expect(el.querySelectorAll('.kinora-item')).toHaveLength(4);
    expect(el.textContent).toContain('21–24 of 24');
  });

  it('removes the element on destroy', () => {
    const f = create({ items });
    const host = f.nativeElement as HTMLElement;
    f.destroy();
    expect(host.querySelector('kinora-player')).toBeNull();
  });
});
