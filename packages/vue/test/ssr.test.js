// @vitest-environment node
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
describe('@kanoza/vue-video-player SSR', () => {
    it('imports and renders on the server without touching browser globals', async () => {
        expect(typeof document).toBe('undefined');
        const { KanozaPlayer } = await import('../src/index.js');
        const html = await renderToString(createSSRApp(KanozaPlayer, { items: [{ id: 'a', src: 'https://x/a.mp4' }] }));
        expect(html).toContain('<kanoza-player');
    });
});
//# sourceMappingURL=ssr.test.js.map