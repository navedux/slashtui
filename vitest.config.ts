import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.{ts,tsx}', 'scripts/*.test.mjs'],
    testTimeout: 20_000,
    disableConsoleIntercept: true, // Ink patches the real console; vitest's stand-in can't be patched
    maxConcurrency: 40,
  },
});
