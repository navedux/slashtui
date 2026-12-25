import {expect, test} from 'vitest';
import {makeTerm} from '../src/testing/index.js';

test('reads the screen the way a person sees it', async () => {
  const term = makeTerm(10, 3);
  term.stdout.write('one\ntwo\nthree\nfour');
  await term.settle(0);
  expect(term.screen()).toEqual(['two', 'three', 'four']);
  expect(term.text()).toBe('one\ntwo\nthree\nfour');
  expect(term.cursor()).toEqual({x: 4, row: 'four'});
});

test('a row the terminal wrapped is one row in text()', async () => {
  const term = makeTerm(6, 4);
  term.stdout.write('abcdefgh\nend');
  await term.settle(0);
  expect(term.screen()).toEqual(['abcdef', 'gh', 'end', '']);
  expect(term.text()).toBe('abcdefgh\nend\n');
});

test('narrowing wraps rows again, like Cursor does', async () => {
  const term = makeTerm(10, 4);
  term.stdout.write('0123456789\nend');
  await term.resize(5, 4);
  expect(term.screen()).toEqual(['01234', '56789', 'end', '']);
});

test('typing reaches stdin', async () => {
  const term = makeTerm(10, 4);
  let got = '';
  term.stdin.on('readable', () => { got += String(term.stdin.read()); });
  await term.type('hi');
  expect(got).toBe('hi');
});
