import {describe, expect, test} from 'vitest';
import {start, words, type Entry} from './turn.js';

const count = (text: string, word: string) => text.split(word).length - 1;
const answer = (id: string, text: string, done = true): Entry => ({id, kind: 'text', text, done});

describe.concurrent('what people will run into', () => {
  test.concurrent.each([[24, [12, 30, 11, 24]], [40, [10, 40, 16]]] as [number, number[]][])('the window gets shorter and taller while an answer streams, from %i rows', async (rows, heights) => {
    const {term, stop, put} = start(80, rows, {before: 5});
    await term.settle();
    const text = words.join(' ');
    let step = 0;
    for (let n = 50; n < text.length + 50; n += 50) {
      put(answer('a', text.slice(0, n), n >= text.length));
      await term.settle(36);
      if (n % 400 === 0 && step < heights.length) { await term.resize(80, heights[step++]!); await term.settle(60); }
    }
    await term.settle(400);
    const all = term.text();
    expect({repeated: words.filter(word => count(all, word) > 1).length, missing: words.filter(word => count(all, word) === 0).length, frames: count(all, '╭'), shell: [0, 1, 2, 3, 4].map(i => count(all, `shell line ${i}`))}).toEqual({repeated: 0, missing: 0, frames: 1, shell: [1, 1, 1, 1, 1]});
    await stop();
  });

  test.concurrent('a new conversation after the list is emptied', async () => {
    const {term, stop, list} = start(80, 24);
    await term.settle();
    list([answer('a', 'first one'), answer('b', 'second one')]); await term.settle();
    list([]); await term.settle();
    list([answer('c', 'after reset')]); await term.settle();
    list([answer('c', 'after reset'), answer('d', 'and one more')]); await term.settle();
    const all = term.text();
    expect(['first one', 'second one', 'after reset', 'and one more'].map(text => count(all, text))).toEqual([1, 1, 1, 1]);
    await stop();
  });

  test.concurrent('old entries dropped from the front to save memory', async () => {
    const {term, stop, list} = start(80, 24);
    await term.settle();
    const all = Array.from({length: 30}, (_, i) => answer(`e${i}`, `entry-${String(i).padStart(2, '0')}-end`));
    for (let i = 1; i <= 30; i++) { list(all.slice(Math.max(0, i - 5), i)); await term.settle(20); }
    await term.settle(80);
    expect(all.filter((_, i) => count(term.text(), `entry-${String(i).padStart(2, '0')}-end`) !== 1)).toEqual([]);
    await stop();
  });

  test.concurrent('leaving right after the last line, also in the middle of a drag', async () => {
    for (const drag of [false, true]) {
      const {term, stop, put} = start(80, 24);
      await term.settle();
      put(answer('a', words.slice(0, 100).join(' '), false)); await term.settle();
      if (drag) await term.resize(60, 24);
      put(answer('a', words.join(' ')));
      await stop();
      await term.settle(20);
      const all = term.text();
      expect({drag, repeated: words.filter(word => count(all, word) > 1).length, missing: words.filter(word => count(all, word) === 0).length}).toEqual({drag, repeated: 0, missing: 0});
    }
  });

  test.concurrent('2,000 rows arriving in one piece', async () => {
    const {term, stop, put} = start(80, 24);
    await term.settle();
    put(answer('a', Array.from({length: 2000}, (_, i) => `row-${String(i).padStart(4, '0')}-end`).join('\n')));
    await term.settle(300);
    const all = term.text();
    expect(Array.from({length: 2000}, (_, i) => i).filter(i => count(all, `row-${String(i).padStart(4, '0')}-end`) !== 1)).toEqual([]);
    expect(term.screen().join('\n')).toContain('Working');
    await stop();
  });

  test.concurrent('a terminal that says it has 0 columns', async () => {
    const {term, stop, put} = start(80, 24, {columns: 0});
    await term.settle();
    put(answer('a', 'hello')); await term.settle();
    expect(term.text()).toContain('hello');
    expect(term.text()).not.toContain('too narrow');
    await stop();
  });
});
