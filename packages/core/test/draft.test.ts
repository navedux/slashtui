import {describe, expect, test} from 'vitest';
import {edit, insert, layoutDraft, moveRow, type Draft, type EditCommand} from '../src/input/draft.js';

/** `|` is where the cursor is. */
const at = (marked: string): Draft => ({text: marked.replace('|', ''), at: marked.indexOf('|')});
const mark = ({text, at: position}: Draft) => `${text.slice(0, position)}|${text.slice(position)}`;

describe('editing', () => {
  test.each<[EditCommand, string, string]>([
    ['left', 'ab|', 'a|b'],
    ['left', 'a👩‍💻|b', 'a|👩‍💻b'],
    ['right', 'a|é', 'aé|'],
    ['right', 'ab|', 'ab|'],
    ['wordLeft', 'open src/pay|', 'open src/|pay'],
    ['wordLeft', 'open  |', '|open  '],
    ['wordRight', '|open src/pay', 'open| src/pay'],
    ['wordRight', 'open| src/pay', 'open src|/pay'],
    ['lineStart', 'one\ntw|o', 'one\n|two'],
    ['lineEnd', 'o|ne\ntwo', 'one|\ntwo'],
    ['deleteBack', 'a👩‍💻|', 'a|'],
    ['deleteBack', '|a', '|a'],
    ['deleteForward', '|日本', '|本'],
    ['deleteWord', 'fix the test|', 'fix the |'],
    ['deleteWord', 'src/pay/charge.ts |', 'src/pay/charge.|'],
    ['clearLine', 'one\ntw|o\nthree', 'one\n|\nthree'],
  ])('%s: %s', (command, before, after) => {
    expect(mark(edit(at(before), command))).toBe(after);
  });

  test('typing goes where the cursor is', () => {
    expect(mark(insert(at('ac|'), 'b'))).toBe('acb|');
    expect(mark(insert(at('a|c'), 'b'))).toBe('ab|c');
  });

  test('codes never get in, line breaks become \\n', () => {
    expect(insert(at('|'), 'a\x1b[31mb\x07\r\nc\rd').text).toBe('ab\nc\nd');
  });
});

const show = (draft: Draft, width: number) => {
  const {rows, caret} = layoutDraft(draft, width);
  return rows.map(({text}, i) => (i === caret.row ? `${text.slice(0, caret.x).padEnd(caret.x)}|${text.slice(caret.x)}` : text));
};

describe('rows on screen', () => {
  test.each([
    ['|', 10, ['|']],
    ['fix the test|', 20, ['fix the test|']],
    ['fix the failing test|', 10, ['fix the', 'failing', 'test|']],
    ['fix the |failing test', 10, ['fix the', '|failing', 'test']],
    ['one\n|', 10, ['one', '|']],
    ['one\n\ntwo|', 10, ['one', '', 'two|']],
    ['one|\ntwo', 10, ['one|', 'two']],
    ['abcdefghijkl|', 5, ['abcde', 'fghij', 'kl|']],
    ['日本語テ|スト', 6, ['日本語', 'テスト']],
  ])('%j at %i', (marked, width, rows) => {
    if (marked.includes('日')) expect(layoutDraft(at(marked), width).rows.map(({text}) => text)).toEqual(rows);
    else expect(show(at(marked), width)).toEqual(rows);
  });

  test('the cursor counts cells, not characters', () => {
    expect(layoutDraft(at('日本|'), 10).caret).toEqual({row: 0, x: 4});
  });

  test('something can be shown as something else, and still counts as one character', () => {
    const {rows, caret} = layoutDraft(at('see X| now'), 14, character => (character === 'X' ? '[Pasted 42 lines]' : character));
    expect(rows.map(({text}) => text)).toEqual(['see', '[Pasted 42 lin', 'es] now']);
    expect(caret).toEqual({row: 2, x: 3});
  });
});

describe('up and down', () => {
  const text = 'a longer line\nab\nanother line';
  test('keep the column, also past a short line', () => {
    const start: Draft = {text, at: 8};
    const middle = moveRow(start, 1, 20)!;
    expect(mark(middle.draft)).toBe('a longer line\nab|\nanother line');
    expect(mark(moveRow(middle.draft, 1, 20, middle.goal)!.draft)).toBe('a longer line\nab\nanother |line');
  });
  test('say when there is no row in that direction', () => {
    expect(moveRow({text, at: 2}, -1, 20)).toBeUndefined();
    expect(moveRow({text, at: text.length}, 1, 20)).toBeUndefined();
  });
});
