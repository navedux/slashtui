import {Text} from 'ink';
import {useEffect, useState} from 'react';
import {expect, test} from 'vitest';
import {open} from './app.js';
import {start} from './turn.js';

const wait = (ms: number) => new Promise(done => { setTimeout(done, ms); });
const block = (ms: number) => { const end = Date.now() + ms; while (Date.now() < end); };
const question = '\x1b[6n';

// Many apps load something big right after their first screen. The answer is there by then, only not read yet.
test('an app that was too busy to listen for a while still listens after that', async () => {
  const {term, stop, put} = start(80, 24, {delay: 15});
  await wait(5);
  expect(term.bytes()).toContain(question);
  block(1500);
  await wait(400);
  const before = term.bytes().length;
  put({id: 'a', kind: 'text', text: 'hello', done: true});
  await wait(100);
  expect(term.bytes().slice(before)).toContain(question);
  await stop();
});

// Like "Building", and then something that blocks until it's built.
test('a console line is on screen before the app gets busy', async () => {
  const app = await open(<Text>ready</Text>);
  console.log('Building');
  expect(app.bytes()).toContain('Building'); // nothing else had a turn yet
  await app.stop();
});

// Like a log that comes in faster than anyone can read.
test('an app that changes all the time draws about 30 pictures a second', async () => {
  const Counter = () => {
    const [count, setCount] = useState(0);
    useEffect(() => {
      let next: NodeJS.Immediate;
      const go = () => {
        setCount(now => now + 1);
        next = setImmediate(go);
      };
      go();
      return () => clearImmediate(next);
    }, []);
    return <Text>{count}</Text>;
  };
  const app = await open(<Counter />);
  const pictures = () => app.bytes().split('\x1b[?2026h').length;
  const [before, start] = [pictures(), Date.now()];
  await wait(500);
  expect(pictures() - before).toBeLessThanOrEqual((Date.now() - start) / 33 + 2);
  await app.stop();
});
