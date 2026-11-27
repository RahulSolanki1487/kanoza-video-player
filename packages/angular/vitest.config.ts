import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Components are JIT-compiled from source in tests (the published build is AOT, partial mode).
  test: { environment: 'jsdom', globals: true, include: ['test/**/*.test.ts'], setupFiles: ['test/setup.ts'] },
});
