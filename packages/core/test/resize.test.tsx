import {describe, expect, test} from 'vitest';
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
