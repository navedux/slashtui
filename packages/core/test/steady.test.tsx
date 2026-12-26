import {Text} from 'ink';
import {useEffect, useState} from 'react';
import {expect, test} from 'vitest';
import {Scrollback, type Drawing} from '../src/history/scrollback.js';
import {useSteady} from '../src/motion/steady.js';
import {open, wait} from './app.js';

const words = Array.from({length: 50}, (_, i) => `w${i}`);
const redraws = (bytes: string) => bytes.split('\x1b[?2026h').length - 1;

let put: (text: string, done?: boolean) => void = () => {};
const draw = ({text, done}: {id: string; text: string; done: boolean}, {from}: {from: number}): Drawing => ({
  blocks: from === 0 ? [{key: 'all', node: <Text>{text}</Text>, end: 1}] : [],
  settled: done ? 1 : 0,
  done,
});
function Answer() {
  const [entry, change] = useState({id: 'a', text: '', done: false});
  useEffect(() => {
    put = (text, done = false) => change({id: 'a', text, done});
  }, []);
  return <Scrollback entries={[entry]} draw={draw} log={() => null} />;
}

test('reduced motion: new text appears at most four times a second, and all of it does', async () => {
  const app = await open(<Answer />, {size: [120, 24], reducedMotion: true});
  const before = app.bytes().length;
  const startedAt = Date.now();
  for (let i = 1; i <= words.length; i++) {
    put(words.slice(0, i).join(' '));
    await wait(15);
  }
  const quarters = Math.ceil((Date.now() - startedAt) / 250);
  const changes = redraws(app.bytes().slice(before));
  expect(changes).toBeGreaterThan(1);
  expect(changes).toBeLessThanOrEqual(quarters + 1);
  await wait(300);
  await app.settle();
  expect(app.text().replaceAll(/\s+/g, ' ')).toContain(words.join(' '));
  await app.stop();
});

test('a change after a quiet moment shows at once', async () => {
  const app = await open(<Answer />, {reducedMotion: true});
  await wait(300);
  put('hello');
  await wait(80);
  expect(app.text()).toContain('hello');
  await app.stop();
});

test('leaving prints what had not appeared yet', async () => {
  const app = await open(<Answer />, {reducedMotion: true});
  put('first');
  await wait(40);
  put('first and last', true);
  await app.stop();
  expect(app.text()).toContain('first and last');
});

test('with motion, nothing waits', async () => {
  const pictures: Array<[value: string, shown: string]> = [];
  let change: (value: string) => void = () => {};
  function Value() {
    const [value, set] = useState('a');
    const steady = useSteady(value);
    pictures.push([value, steady]);
    useEffect(() => {
      change = set;
    }, []);
    return <Text>{steady}</Text>;
  }
  const app = await open(<Value />);
  for (const next of ['b', 'c', 'd']) {
    change(next);
    while (pictures.at(-1)?.[0] !== next) await wait(1);
  }
  await app.stop();
  // No picture may ever be behind its value. A stopwatch here would only measure the computer.
  expect(pictures.filter(([value, shown]) => shown !== value)).toEqual([]);
});
