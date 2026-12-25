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
  rows.map(row => (row.kind === 'gap' ? `~ ${row.hidden}` : row.kind === 'note' ? `# ${row.text}` : `${row.line} ${{add: '+', remove: '-', same: ' '}[row.kind]} ${plainText(row.spans)}`));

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
    expect(diffLines({before: 'a', after: 'a'})).toEqual({rows: [], added: 0, removed: 0, files: 1});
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

  test('a patch that makes no sense says so, and shows itself', () => {
    const {problem, rows} = diffLines({patch: '@@ -1,2 +1,2 @@\n-a\n'});
    expect(problem).toMatch(/^This patch can't be read/);
    expect(show(rows)).toEqual(['# @@ -1,2 +1,2 @@', '# -a']);
    expect(diffLines({patch: '*** Begin Patch\n*** Delete File: a.ts\n*** End Patch\n'})).toMatchObject({problem: "This patch can't be read.", added: 0});
    expect(diffLines({before, after}).problem).toBeUndefined();
  });
});

describe('what a patch does besides changing lines', () => {
  const one = (name: string) => `--- a/${name}\n+++ b/${name}\n@@ -1 +1 @@\n-a\n+b\n`;

  test('one file: its name shows only when the title says something else', () => {
    expect(show(diffLines({patch: one('src/a.ts')}, {filename: 'src/a.ts'}).rows)).toEqual(['1 - a', '1 + b']);
    expect(show(diffLines({patch: one('src/a.ts')}, {filename: '/Users/me/shop/src/a.ts'}).rows)).toEqual(['1 - a', '1 + b']);
    expect(show(diffLines({patch: one('.github/deploy.yml')}, {filename: 'src/a.ts'}).rows)).toEqual(['# .github/deploy.yml', '1 - a', '1 + b']);
    // The end of a name isn't the name.
    expect(show(diffLines({patch: one('extra.ts')}, {filename: 'a.ts'}).rows)[0]).toBe('# extra.ts');
  });

  test('several files: every one has its name, and its own line numbers', () => {
    const {rows, files, added, removed} = diffLines({patch: one('a.ts') + one('b.ts').replaceAll('-1 +1', '-9 +9')}, {filename: 'a.ts'});
    expect(show(rows)).toEqual(['# a.ts', '1 - a', '1 + b', '# b.ts', '~ 8', '9 - a', '9 + b']);
    expect([files, added, removed]).toEqual([2, 2, 2]);
  });

  test.each([
    ['diff --git a/a.ts b/b.ts\nsimilarity index 100%\nrename from a.ts\nrename to b.ts\n', 'a.ts becomes b.ts'],
    ['diff --git a/a.ts b/b.ts\nsimilarity index 100%\ncopy from a.ts\ncopy to b.ts\n', 'a.ts is copied to b.ts'],
    ['diff --git a/a.ts b/a.ts\ndeleted file mode 100644\nindex 123..000\n', 'a.ts is deleted'],
    ['diff --git a/a.ts b/a.ts\nnew file mode 100644\nindex 000..123\n', 'a.ts is new'],
    ['diff --git a/a.sh b/a.sh\nold mode 100644\nnew mode 100755\n', 'a.sh gets mode 100755 instead of 100644'],
    ['diff --git a/a.png b/a.png\nindex 1..2 100644\nBinary files a/a.png and b/a.png differ\n', 'Binary files a/a.png and b/a.png differ'],
    ['--- a/a.ts\n+++ /dev/null\n@@ -1 +0,0 @@\n-a\n', 'a.ts is deleted'],
    ['--- /dev/null\n+++ b/a.ts\n@@ -0,0 +1 @@\n+a\n', 'a.ts is new'],
    ['--- a/a.ts\n+++ b/b.ts\n@@ -1 +1 @@\n-a\n+b\n', 'a.ts becomes b.ts'],
  ])('%j', (patch, words) => {
    const {rows, problem} = diffLines({patch}, {filename: 'a.ts'});
    expect(problem).toBeUndefined();
    expect(show(rows)[0]).toBe(`# ${words}`);
  });

  test('a line that belongs to nothing is shown as it is', () => {
    const {rows} = diffLines({patch: `${one('a.ts')}*** Delete File: b.ts\nOnly in lib: c\u202e.ts\n`}, {filename: 'a.ts'});
    expect(show(rows)).toEqual(['# *** Delete File: b.ts', '# Only in lib: c⟨U+202E⟩.ts', '1 - a', '1 + b']);
  });

  test('a removed line that looks like a header is still a line', () => {
    const {rows} = diffLines({patch: '--- a/a.sql\n+++ b/a.sql\n@@ -1,2 +1 @@\n--- a comment\n same\n'}, {filename: 'a.sql'});
    expect(show(rows)).toEqual(['1 - -- a comment', '1   same']);
  });
});

test.each([
  [0, '0ms'],
  [Number.NaN, '0ms'],
  [-5, '0ms'],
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
  // A provider that leaves a number out gives NaN.
  expect([NaN, -5000, -0.4].map(formatCount)).toEqual(['0', '0', '0']);
  expect([NaN, -1].map(formatCost)).toEqual(['$0', '$0']);
});

test.each([
  [0, '0s'],
  [999, '0s'],
  [4900, '4s'],
  [64_900, '1m 04s'],
])('%i ms that still counts is %s', (ms, text) => {
  expect(formatDuration(ms, {whole: true})).toBe(text);
});
