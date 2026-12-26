import {expect, test} from 'vitest';
import {copy} from '../apps/docs/site/copy.js';

const source = {textContent: 'npx slashtui\n'};

test('a copy button copies exactly what stands next to it', async () => {
  const copied = [];
  expect(await copy(source, {clipboard: {writeText: async text => void copied.push(text)}, selection: undefined})).toBe(true);
  expect(copied).toEqual(['npx slashtui']);
});

test.each([
  ['refuses', {writeText: () => Promise.reject(new Error('NotAllowedError'))}],
  ['is not there', null],
])('when the clipboard %s, the text is selected and nothing says "Copied"', async (_, clipboard) => {
  let selected;
  expect(await copy(source, {clipboard, selection: {selectAllChildren: node => (selected = node)}})).toBe(false);
  expect(selected).toBe(source);
});
