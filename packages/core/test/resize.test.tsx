import {Text} from 'ink';
import {describe, expect, test} from 'vitest';
import {startApp} from '../src/app/render-app.js';
import {useScreen} from '../src/app/screen.js';
import {makeTerm} from '../src/testing/index.js';
import {clean, problems, start, words, type Look} from './turn.js';

// Columns to visit, and when: after this many characters have streamed in.
const drags: Record<string, {pause: number; at: Record<number, number[]>}> = {
  'three jumps': {pause: 50, at: {600: [52], 1200: [110], 1500: [64]}},
  'a quick drag': {pause: 9, at: {600: Array.from({length: 30}, (_, i) => 79 - i), 1400: Array.from({length: 30}, (_, i) => 51 + i)}},
  'a slow drag': {pause: 340, at: {600: Array.from({length: 14}, (_, i) => 78 - 2 * i)}},
  'two sizes before one redraw': {pause: 0, at: {600: [70, 55], 1000: [90, 72, 58]}},
  'back and forth': {pause: 12, at: {400: [79, 71, 60, 48, 55, 70, 90, 66, 45, 44, 43, 80], 1200: [100, 60, 41, 75]}},
};
const cases = Object.keys(drags).flatMap(drag => [0, 6, 30].flatMap(before => [24, 16].map(rows => ({drag, before, rows, look: 'frame' as Look})))).concat([{drag: 'a quick drag', before: 6, rows: 24, look: 'bar'}]);

describe.concurrent('dragging the window while an answer streams', () => {
  test.concurrent.each(cases)('$look, $drag, $rows rows, after $before shell lines', async ({drag, before, rows, look}) => {
    const {term, stop, put} = start(80, rows, {look, before});
    await term.settle();
    const text = words.join(' ');
    const {pause, at} = drags[drag]!;
    for (let n = 50; n < text.length + 50; n += 50) {
      put({id: 'a', kind: 'text', text: text.slice(0, n), done: false});
      await term.settle(36);
      for (const columns of at[n] ?? []) { await term.resize(columns, rows); if (pause > 0) await term.settle(pause); }
    }
    put({id: 'a', kind: 'text', text, done: true});
    await term.settle(80);
    await term.resize(60, rows);
    await term.resize(50, rows);
    await term.settle(1000);
    expect(problems(term, {look, before})).toEqual(clean);
    await stop();
  });

  test.concurrent('under 40 columns, one line stands in for the app until there is room again', async () => {
    const {term, stop, put} = start(80, 24);
    const answer = (length: number, done: boolean) => put({id: 'a', kind: 'text', text: words.slice(0, length).join(' '), done});
    await term.settle();
    answer(200, false);
    await term.settle();
    await term.resize(39, 24);
    await term.settle(500);
    expect(term.screen().filter(row => row !== '').at(-1)).toBe('Terminal too narrow (need 40 columns)');
    expect(term.screen().join('\n')).not.toContain('Working');
    answer(330, true); // it finishes while nobody can see it
    await term.settle();
    await term.resize(80, 24);
    await term.settle(500);
    expect(problems(term)).toEqual(clean);
    expect(term.text()).not.toContain('too narrow');
    await stop();
  });
});

function Tall() {
  const {width} = useScreen();
  return Array.from({length: 8}, (_, i) => <Text key={i}>{`row ${i} `.padEnd(width, '.')}</Text>);
}
const tall = async (delay: number, before: number, sizes: [columns: number, pause: number][]) => {
  const term = makeTerm(80, 24, {delay});
  const shell = Array.from({length: before}, (_, i) => `shell line ${i}`);
  for (const line of shell) term.stdout.write(line + '\n');
  const app = startApp(<Tall />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {TERM: 'xterm-256color', TERM_PROGRAM: 'vscode', SLASHTUI_THEME: 'dark'}});
  await term.settle();
  for (const [columns, pause] of sizes) { await term.resize(columns, 24); await term.settle(pause); }
  await term.settle(500);
  const width = sizes.at(-1)![0] - 2;
  expect(term.text().trimEnd().split('\n')).toEqual([...shell, ...Array.from({length: 8}, (_, i) => `row ${i} `.padEnd(width, '.'))]);
  app.unmount();
  await app.waitUntilExit();
};
describe.concurrent('a tall app in a window that has room', () => {
  // Like a split pane, or a bigger font size. Rows that wrap don't push its first ones out of the window.
  test.concurrent.each([0, 8, 30].flatMap(delay => [72, 60, 45].map(columns => ({delay, columns}))))('a jump to $columns columns, $delay ms away', ({delay, columns}) => tall(delay, 0, [[columns, 0]]));

  test.concurrent.each([0, 3, 30])('after a drag it is as wide as the window again, with %i lines above it', before => tall(3, before, Array.from({length: 20}, (_, i) => [79 - i, 16])));

  // A redraw for the narrow window arrives in a wider one, where the rows don't wrap any more. It would go up too far, into what the shell printed.
  test.concurrent.each([3, 8, 15].flatMap(delay => [76, 77].map(columns => ({delay, columns}))))('a hand that turns around at $columns columns, $delay ms away', ({delay, columns}) => tall(delay, 3, [[columns, 8 + delay], [78, 0]]));
});
