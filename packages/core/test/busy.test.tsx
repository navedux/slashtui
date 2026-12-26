import {expect, test} from 'vitest';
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
