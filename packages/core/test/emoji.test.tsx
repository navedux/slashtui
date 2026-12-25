import {expect, test} from 'vitest';
import {start} from './turn.js';

const count = (text: string, word: string) => text.split(word).length - 1;

test.each(['👩‍💻', '👍🏽', '🇮🇳', '⚠️', '日本', '👨‍👩‍👧‍👦'])('an answer full of %s is printed once', async emoji => {
  const {term, stop, put} = start(80, 24);
  await term.settle();
  const words = Array.from({length: 120}, (_, i) => `n${String(i).padStart(3, '0')}${emoji}`);
  const text = words.join(' ');
  for (let n = 60; n < text.length + 60; n += 60) { put({id: 'a', kind: 'text', text: text.slice(0, n), done: n >= text.length}); await term.settle(36); }
  await term.settle(80);
  const all = term.text();
  const names = words.map((_, i) => `n${String(i).padStart(3, '0')}`);
  expect({repeated: names.filter(name => count(all, name) > 1).length, missing: names.filter(name => count(all, name) === 0).length, frames: count(all, '╭'), status: count(all, 'Working')}).toEqual({repeated: 0, missing: 0, frames: 1, status: 1});
  await stop();
});

test('typing 👩‍💻 in a full-width prompt box leaves nothing behind', async () => {
  const {term, stop, draft} = start(80, 24);
  await term.settle();
  for (const text of ['👩‍💻', '👩‍💻 h', '👩‍💻 he', '👩‍💻 hel', '👩‍💻 hello']) { draft(text); await term.settle(50); }
  expect({frames: count(term.text(), '╭'), status: count(term.text(), 'Working')}).toEqual({frames: 1, status: 1});
  await stop();
});
