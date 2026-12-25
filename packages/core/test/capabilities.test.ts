import {expect, test} from 'vitest';
import {detectCapabilities, type Surroundings} from '../src/terminal/capabilities.js';

const terminal = (depth = 24) => ({isTTY: true, columns: 80, rows: 24, getColorDepth: () => depth});
const see = (env: Surroundings['env'], more: Partial<Surroundings> = {}) => detectCapabilities({env, argv: [], platform: 'darwin', stdout: terminal(), hasKeyboard: true, ...more});

test.each([
  ['NO_COLOR beats everything', {NO_COLOR: '1', FORCE_COLOR: '3'}, {}, 'none'],
  ['an empty NO_COLOR counts as not set', {NO_COLOR: ''}, {}, 'truecolor'],
  ['--no-color', {FORCE_COLOR: '3'}, {argv: ['--no-color']}, 'none'],
  ['FORCE_COLOR=0', {FORCE_COLOR: '0'}, {}, 'none'],
  ['FORCE_COLOR=1 beats TERM=dumb', {FORCE_COLOR: '1', TERM: 'dumb'}, {}, 'ansi16'],
  ['FORCE_COLOR=2', {FORCE_COLOR: '2'}, {}, 'ansi256'],
  ['FORCE_COLOR=3 without a terminal', {FORCE_COLOR: '3'}, {stdout: {}}, 'truecolor'],
  ['TERM=dumb', {TERM: 'dumb'}, {}, 'none'],
  ['not a terminal', {}, {stdout: {}}, 'none'],
  ['a terminal that reports 256 colours', {}, {stdout: terminal(8)}, 'ansi256'],
  ['a terminal that reports 16 colours', {}, {stdout: terminal(4)}, 'ansi16'],
  ['a terminal that reports none', {}, {stdout: terminal(1)}, 'none'],
] as [string, Surroundings['env'], Partial<Surroundings>, string][])('colour level: %s', (_name, env, more, level) => {
  expect(see(env, more).colorLevel).toBe(level);
});

test('log mode', () => {
  expect(see({}).interactive).toBe(true);
  for (const CI of ['', '0', 'false']) expect(see({CI}).interactive).toBe(true);
  for (const CI of ['1', 'true', 'woodpecker']) expect(see({CI}).interactive).toBe(false);
  expect(see({}, {stdout: {}}).interactive).toBe(false);
  expect(see({}, {hasKeyboard: false}).interactive).toBe(false);
});

test('plain characters', () => {
  expect(see({}).unicode).toBe(true);
  expect(see({SLASHTUI_ASCII: '1'}).unicode).toBe(false);
  expect(see({TERM: 'dumb'}).unicode).toBe(false);
  expect(see({}, {platform: 'win32'}).unicode).toBe(false);
  expect(see({WT_SESSION: 'x'}, {platform: 'win32'}).unicode).toBe(true);
});

test('links and size', () => {
  expect(see({TERM_PROGRAM: 'vscode'}).hyperlinks).toBe(true);
  expect(see({TERM_PROGRAM: 'vscode', TMUX: '/tmp/x'}).hyperlinks).toBe(false);
  expect(see({TERM_PROGRAM: 'Apple_Terminal'}).hyperlinks).toBe(false);
  expect(see({}, {stdout: {...terminal(), columns: 0, rows: 0}})).toMatchObject({columns: 80, rows: 24});
});
