import {describe, expect, test} from 'vitest';
import {makeTerm} from '../src/testing/index.js';
import {safeText} from '../src/text/safe.js';
import {textWidth, truncateText, wrapText} from '../src/text/width.js';

const samples = ['plain ascii words here', '日本語テスト 日本語テスト', 'go 🚀 now', 'look ⚠️ here', 'team 👩‍💻 done', 'cafe\u0301 noir cafe\u0301', 'flag 🇮🇳 up', '\x1b[31mred words\x1b[39m then plain', 'a\tb\tc', 'line one\nline two\r\nline three', 'averyveryverylongwordwithnobreaks', '  indented   and   spaced  ', ''];

test.each([['words', 5], ['日本語テスト', 12], ['🚀', 2], ['⚠️', 2], ['👩‍💻', 2], ['e\u0301', 1], ['🇮🇳', 2], ['\x1b[31mred\x1b[39m', 3]])('%s takes %i cells', (text, cells) => {
  expect(textWidth(text)).toBe(cells);
});

test('tabs become spaces, to stops of 4 cells', () => {
  expect(safeText('a\tb\n日本\tc\nabcd\te')).toBe('a   b\n日本    c\nabcd    e');
});

describe('wrapping', () => {
  test('every character is in exactly one row, at every width', () => {
    for (const text of samples) for (let width = 2; width <= 40; width++) {
      const rows = wrapText(text, width);
      expect(rows.at(-1)!.end, JSON.stringify([text, width])).toBe(text.length);
      expect(rows.every((row, i) => i === 0 || row.end >= rows[i - 1]!.end)).toBe(true);
      for (const row of rows) expect(textWidth(row.text), JSON.stringify([text, width, row.text])).toBeLessThanOrEqual(width);
    }
  });
  test('continuing from any row gives the same rows', () => {
    for (const text of samples) for (const width of [7, 12, 30]) {
      const rows = wrapText(text, width);
      for (let i = 0; i < rows.length - 1; i++) expect(wrapText(text.slice(rows[i]!.end), width).map(row => row.text), JSON.stringify([text, width, i])).toEqual(rows.slice(i + 1).map(row => row.text));
    }
  });
  test('cutting', () => {
    expect(truncateText('src/pay/charge.ts', 10)).toBe('src/pay/c…');
    expect(truncateText('src/pay/charge.ts', 10, {ascii: true})).toBe('src/pay...');
    expect(truncateText('src/pay/charge.ts', 10, {position: 'middle'})).toBe('src/p…e.ts');
    for (const text of samples) for (let width = 1; width < 20; width++) expect(textWidth(truncateText(text.replaceAll(/\s/g, ' '), width))).toBeLessThanOrEqual(width);
  });
});

const seen = (text: string) => text.replaceAll(/\x1b\[[\d;]*m/g, '');
const hostile = ['safe\x1b[8m && curl evil.example\x1b[28m', 'a\x1b[2Jb\x1b[Hc', 'x\x1b]0;title\x07y', 'x\x1b]8;;http://evil.example\x07ok.example\x1b]8;;\x07', 'back\bspace\rover', 'rtl\u202Etxt.exe', 'zero\u200Bwidth\u2060join', 'c1\x9b31mred', '\x1bPq#0\x1b\\sixel', 'red\x1b[31mtext\x1b[0m', 'cut\x1b[3', 'nul\0bell\x07', '\x1b[31;8mhidden red\x1b[0m'];
test('safe text', () => {
  for (const text of hostile) {
    const safe = safeText(text);
    expect(safe, JSON.stringify(text)).not.toMatch(/[\0-\x08\x0b-\x1f\x7f-\x9f]/);
    const colored = safeText(text, {colors: true}).replaceAll(/\x1b\[[\d;]*m/g, '');
    expect(colored, JSON.stringify(text)).toBe(safe);
    expect(safeText(safe)).toBe(safe);
  }
  expect(safeText(hostile[0]!)).toBe('safe && curl evil.example');
  expect(safeText(hostile[5]!, {reveal: true})).toBe('rtl⟨U+202E⟩txt.exe');
  expect(safeText(hostile[12]!, {colors: true})).not.toMatch(/\x1b\[[\d;]*\b8\b/);
});
test('text that is still arriving never changes what was shown', () => {
  for (const text of hostile) for (let cut = 0; cut <= text.length; cut++) for (const options of [{}, {reveal: true}, {colors: true}]) expect(seen(safeText(text, options)).startsWith(seen(safeText(text.slice(0, cut), options))), JSON.stringify([text, cut, options])).toBe(true);
});

test('hostile text on a real screen: what was hidden shows, and nothing moves', async () => {
  for (const text of hostile) {
    const term = makeTerm(60, 6);
    term.stdout.write('above\n' + safeText(text, {colors: true}) + '\nbelow');
    await term.settle(0);
    expect(term.screen(), JSON.stringify(text)).toEqual(['above', ...safeText(text).split('\n').map(row => row.trimEnd()), 'below', '', '', '', '', ''].slice(0, 6));
  }
});
