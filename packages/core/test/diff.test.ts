import {describe, expect, test} from 'vitest';
import {diffLines, type DiffLine, type DiffRow} from '../src/text/diff.js';
import {formatCost, formatCount, formatDuration} from '../src/text/numbers.js';
import {plainText} from '../src/text/spans.js';

const before = `import {post} from './network.js';

export async function charge(cart) {
  const res = await post('/pay', cart);
  if (!res.ok) return charge(cart);
  return res.json();
}
`;
const after = before.replace('charge(cart) {', 'charge(cart, tries = 1) {').replace('if (!res.ok) return charge(cart);', 'if (!res.ok && tries > 0) return charge(cart, tries - 1);');
const show = (rows: readonly DiffRow[]) =>
  rows.map(row => (row.kind === 'gap' ? `~ ${row.hidden}` : `${row.line} ${{add: '+', remove: '-', same: ' '}[row.kind]} ${plainText(row.spans)}`));

const expected = [
  "1   import {post} from './network.js';",
  '2   ',
  '3 - export async function charge(cart) {',
  '3 + export async function charge(cart, tries = 1) {',
  "4     const res = await post('/pay', cart);",
  '5 -   if (!res.ok) return charge(cart);',
  '5 +   if (!res.ok && tries > 0) return charge(cart, tries - 1);',
  '6     return res.json();',
  '7   }',
];

describe('a diff', () => {
  test('from before and after', () => {
    const diff = diffLines({before, after});
    expect(show(diff.rows)).toEqual(expected);
    expect([diff.added, diff.removed]).toEqual([2, 2]);
  });

  test('from a patch', () => {
    const patch = `--- a/src/pay/charge.ts
+++ b/src/pay/charge.ts
@@ -1,7 +1,7 @@
 import {post} from './network.js';
 
-export async function charge(cart) {
+export async function charge(cart, tries = 1) {
   const res = await post('/pay', cart);
-  if (!res.ok) return charge(cart);
+  if (!res.ok && tries > 0) return charge(cart, tries - 1);
   return res.json();
 }
`;
    const diff = diffLines({patch});
    expect(show(diff.rows)).toEqual(expected);
    expect([diff.added, diff.removed]).toEqual([2, 2]);
  });

  test('unchanged lines in between are folded', () => {
    const lines = Array.from({length: 40}, (_, i) => `line ${i + 1}`);
    const changed = lines.with(4, 'five').with(34, 'thirty five');
    const {rows} = diffLines({before: lines.join('\n'), after: changed.join('\n')}, {contextLines: 1});
    expect(show(rows)).toEqual(['~ 3', '4   line 4', '5 - line 5', '5 + five', '6   line 6', '~ 27', '34   line 34', '35 - line 35', '35 + thirty five', '36   line 36', '~ 4']);
  });

  test('a new file, a deleted file, no change, and no line break at the end', () => {
    expect(show(diffLines({before: '', after: 'a\nb'}).rows)).toEqual(['1 + a', '2 + b']);
    expect(show(diffLines({before: 'a\nb', after: ''}).rows)).toEqual(['1 - a', '2 - b']);
    expect(diffLines({before: 'a', after: 'a'})).toEqual({rows: [], added: 0, removed: 0});
    expect(show(diffLines({before: 'a\n', after: 'a\nb'}).rows)).toEqual(['1   a', '2 + b']);
  });

  test('code keeps its colours, and changed words can be marked', () => {
    const {rows} = diffLines({before, after}, {language: 'ts', highlightWords: true});
    const row = rows[3] as DiffLine;
    expect(row.spans.filter(({tone}) => tone === 'keyword').map(({text}) => text)).toEqual(['export', 'async', 'function']);
    expect(row.spans.filter(({band}) => band === 'addWord').map(({text}) => text).join('')).toBe(', tries = 1');
    const plain = diffLines({before, after}, {language: 'ts'}).rows[3] as DiffLine;
    expect(plain.spans.some(({band}) => band)).toBe(false);
  });

  test('codes in a file never reach the screen', () => {
    expect(show(diffLines({before: '', after: 'a\x1b[2Jb\u202e'}).rows)).toEqual(['1 + a⟨U+001B⟩[2Jb⟨U+202E⟩']);
  });

  test('a patch that makes no sense says so', () => {
    expect(() => diffLines({patch: '@@ -1,2 +1,2 @@\n-a\n'})).toThrow("This patch can't be read");
  });
});

test.each([
  [0, '0ms'],
  [12.4, '12ms'],
  [999.6, '1.0s'],
  [4230, '4.2s'],
  [9960, '10s'],
  [12_400, '12s'],
  [59_700, '1m 00s'],
  [64_000, '1m 04s'],
  [3_840_000, '1h 04m'],
])('%i ms is %s', (ms, text) => {
  expect(formatDuration(ms)).toBe(text);
});

test('counts and money', () => {
  expect([0, 999, 1000, 12_440, 99_960, 128_000, 1_240_000].map(formatCount)).toEqual(['0', '999', '1k', '12.4k', '100k', '128k', '1.2M']);
  expect([0, 0.0004, 0.042, 0.5, 1.254].map(formatCost)).toEqual(['$0', '<$0.001', '$0.042', '$0.50', '$1.25']);
});

test.each([
  [0, '0s'],
  [999, '0s'],
  [4900, '4s'],
  [64_900, '1m 04s'],
])('%i ms that still counts is %s', (ms, text) => {
  expect(formatDuration(ms, {whole: true})).toBe(text);
});
