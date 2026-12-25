import {defineConfig} from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/test/**/*.test.{ts,tsx}', 'scripts/*.test.mjs'],
    testTimeout: 20_000,
    disableConsoleIntercept: true, // Ink patches the real console; vitest's stand-in can't be patched
    maxConcurrency: 40,
    env: {FORCE_COLOR: '3'}, // the tests' own terminals decide how many colours an app uses
  },
});
