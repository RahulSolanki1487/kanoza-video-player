// @vitest-environment node
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
describe('@kinora/vue SSR', () => {
    it('imports and renders on the server without touching browser globals', async () => {
        expect(typeof document).toBe('undefined');
        const { KinoraPlayer } = await import('../src/index.js');
        const html = await renderToString(createSSRApp(KinoraPlayer, { items: [{ id: 'a', src: 'https://x/a.mp4' }] }));
        expect(html).toContain('<kinora-player');
    });
});
//# sourceMappingURL=ssr.test.js.map