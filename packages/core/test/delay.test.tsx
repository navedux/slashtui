import {describe, expect, test} from 'vitest';
import {clean, problems, start, words} from './turn.js';

const wait = (ms: number) => new Promise(done => { setTimeout(done, ms); });
const drags: Record<string, [from: number, to: number, msPerColumn: number][]> = {
  'a slow drag': [[80, 60, 33]],
  'a normal drag': [[80, 50, 16]],
  'a very fast drag': [[80, 46, 8]],
  'narrower, wider, narrower': [[80, 58, 12], [58, 96, 8], [96, 52, 8]],
  'one jump': [[61, 60, 0]],
};
const cases = Object.keys(drags).flatMap(drag => [5, 15, 40].flatMap(delay => [6, 30].map(before => ({drag, delay, before}))));

// A terminal and an app are two programs. The window can shrink again before the app's clean-up arrives, and a redraw can be on its way when it shrinks.
describe.concurrent('dragging the window in a terminal that takes time to answer', () => {
  test.concurrent.each(cases)('$drag, $delay ms away, after $before shell lines', async ({drag, delay, before}) => {
    const {term, stop, put} = start(80, 24, {before, delay});
    await term.settle(80 + delay);
    const text = words.join(' ');
    const stream = async () => { for (let n = 50; n < text.length; n += 50) { put({id: 'a', kind: 'text', text: text.slice(0, n), done: false}); await wait(36); } };
    const pull = async () => {
      await wait(300);
      for (const [from, to, pause] of drags[drag]!) { for (let columns = from; columns !== to; columns += Math.sign(to - from)) { await term.resize(columns + Math.sign(to - from), 24); await wait(pause); } }
    };
    await Promise.all([stream(), pull()]);
    put({id: 'a', kind: 'text', text, done: true});
    await term.settle(1000 + 4 * delay);
    expect(problems(term, {before})).toEqual(clean);
    await stop();
  });
});
