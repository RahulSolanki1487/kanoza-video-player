// @vitest-environment node
// Server-side rendering (Next.js, Nuxt, Angular SSR) imports the package in Node, where there is
// no window or document. Importing must not throw and must not touch browser globals.
describe('SSR safety', () => {
  it('has no browser globals in this environment', () => {
    expect(typeof window).toBe('undefined');
    expect(typeof document).toBe('undefined');
  });

  it('imports the package entry and the define entry without throwing', async () => {
    const index = await import('../src/index.js');
    expect(index.KanozaPlayer).toBeTypeOf('function');
    await expect(import('../src/define.js')).resolves.toBeDefined();
  });

  it('pure helpers work without a DOM', async () => {
    const { selectEngine } = await import('../src/index.js');
    expect(selectEngine({ src: 'a.m3u8' }, { mse: true, nativeHls: false, canPlayType: () => true })).toMatchObject({ ok: true });
  });
});
