import {defineConfig} from 'vitest/config';

const core = new URL('packages/core/src/', import.meta.url).pathname;

export default defineConfig({
  resolve: {
    // Longest first. The parts import core the way a project would, and the tests read its source.
    alias: {
      '@slashtui/core/testing': `${core}testing/index.ts`,
      '@slashtui/core': `${core}index.ts`,
    },
  },
  test: {
    include: ['packages/*/test/**/*.test.{ts,tsx}', 'registry/test/**/*.test.{ts,tsx}', 'examples/test/**/*.test.ts', 'scripts/*.test.mjs'],
    testTimeout: 60_000, // for a computer much slower than ours
    disableConsoleIntercept: true, // Ink patches the real console; vitest's stand-in can't be patched
    maxConcurrency: 40,
    env: {FORCE_COLOR: '3'}, // the tests' own terminals decide how many colours an app uses
  },
});
