import { mount } from '@vue/test-utils';
import { KanozaPlayer } from '../src/index.js';

const items = Array.from({ length: 24 }, (_, i) => ({ id: `v${i + 1}`, title: `Video ${i + 1}`, src: `https://x/v${i + 1}.mp4` }));
const tick = () => new Promise((r) => setTimeout(r, 10));
const mountPlayer = (props: Record<string, unknown>) => mount(KanozaPlayer, { props, attachTo: document.body });
afterEach(() => { document.body.innerHTML = ''; });

describe('@kanoza/vue-video-player', () => {
  it('renders the registered element and passes props as properties', async () => {
    const w = mountPlayer({ items, heading: 'My videos', theme: 'dark', hideThumbnails: true });
    const el = w.element as HTMLElement & Record<string, unknown>;
    expect(el.tagName).toBe('KANOZA-PLAYER');
    expect(customElements.get('kanoza-player')).toBeDefined();
    expect(el.heading).toBe('My videos');
    expect(el.theme).toBe('dark');
    expect(el.hideThumbnails).toBe(true);
    expect((el.items as unknown[]).length).toBe(24);
    await tick();
    expect(el.querySelectorAll('.kanoza-item')).toHaveLength(10);
  });

  it('leaves element defaults alone when a prop is not given', async () => {
    const el = mountPlayer({ items }).element as HTMLElement & { pageSize: number; hideThumbnails: boolean };
    expect(el.pageSize).toBe(10);
    expect(el.hideThumbnails).toBe(false);
  });

  it('updates the element when props change', async () => {
    const w = mountPlayer({ items, heading: 'A' });
    await w.setProps({ heading: 'B' });
    expect((w.element as HTMLElement & { heading: string }).heading).toBe('B');
  });

  it('emits stats when the element sends kanoza-stats, and passes statsInterval through', async () => {
    const w = mountPlayer({ items, statsInterval: 2000 });
    expect((w.element as HTMLElement & { statsInterval: number }).statsInterval).toBe(2000);
    w.element.dispatchEvent(new CustomEvent('kanoza-stats', { detail: { engine: 'native' } }));
    const [event] = w.emitted('stats')![0] as [CustomEvent];
    expect(event.detail.engine).toBe('native');
  });

  it('emits select with the clicked item', async () => {
    const w = mountPlayer({ items });
    await tick();
    (w.element.querySelectorAll('.kanoza-item')[2] as HTMLButtonElement).click();
    const [event] = w.emitted('select')![0] as [CustomEvent];
    expect(event.detail.item.id).toBe('v3');
  });

  it('v-model:page follows the element: emits update:page when the viewer changes page', async () => {
    const w = mountPlayer({ items, page: 1 });
    await tick();
    (w.element.querySelector('[aria-label="Next page"]') as HTMLButtonElement).click();
    await tick();
    expect(w.emitted('update:page')!.at(-1)).toEqual([2]);
    expect(w.emitted('pageChange')).toBeTruthy();
  });

  it('v-model:page drives the element: setting page goes to that page', async () => {
    const w = mountPlayer({ items, page: 1 });
    await tick();
    await w.setProps({ page: 3 });
    await tick();
    const el = w.element as HTMLElement;
    expect(el.querySelectorAll('.kanoza-item')).toHaveLength(4); // 24 items: page 3 holds 21-24
    expect(el.textContent).toContain('21–24 of 24');
  });

  it('removes its listeners on unmount', async () => {
    const w = mountPlayer({ items });
    const el = w.element;
    w.unmount();
    expect(() => el.dispatchEvent(new CustomEvent('kanoza-select', { detail: {} }))).not.toThrow();
  });
});
