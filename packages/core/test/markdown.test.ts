import {describe, expect, test} from 'vitest';
import {codeLines} from '../src/text/code.js';
import {markdownLines, plainMarkdown, type Line} from '../src/text/markdown.js';
import type {Span} from '../src/text/spans.js';
import {textWidth} from '../src/text/width.js';

const plain = (spans: readonly Span[]) => spans.map(({text}) => text).join('');
const rows = (lines: readonly Line[]) => lines.map(({spans}) => plain(spans));
const draw = (text: string, width = 40) => rows(markdownLines(text, {width, done: true}).lines);
/** What stands out in a row: `tone+bold(text)`. */
const styles = (text: string, width = 60) =>
  markdownLines(text, {width, done: true}).lines.flatMap(({spans}) =>
    spans
      .filter(({tone, bold, italic, strike, underline}) => tone || bold || italic || strike || underline)
      .map(({text: part, tone, bold, italic, strike, underline}) => `${[tone, bold && 'bold', italic && 'italic', strike && 'strike', underline && 'underline'].filter(Boolean).join('+')}(${part})`),
  );

describe('words', () => {
  test.each([
    ['a **bold** word', ['bold(bold)']],
    ['a *slanted* and _another_ word', ['italic(slanted)', 'italic(another)']],
    ['***both***', ['bold+italic(both)']],
    ['**bold with `code` in it**', ['bold(bold with )', 'code+bold(code)', 'bold( in it)']],
    ['run `pnpm test` now', ['code(pnpm test)']],
    ['use ``a ` b`` here', ['code(a ` b)']],
    ['~~gone~~', ['strike(gone)']],
    ['snake_case_name and 2 * 3 * 4', []],
    ['\\*not slanted\\*', []],
    ['a ** b ** c', []],
  ])('%s', (text, expected) => {
    expect(styles(text)).toEqual(expected);
  });

  test('the marks themselves are gone', () => {
    expect(draw('a **bold** `code` \\*word\\*')).toEqual(['a bold code *word*']);
  });

  test('a mark that never closes is just text', () => {
    expect(draw('a **bold word and `code')).toEqual(['a **bold word and `code']);
  });

  test('a link shows where it goes, unless its text says so already', () => {
    expect(draw('see [the docs](https://x.dev/a) now', 60)).toEqual(['see the docs (https://x.dev/a) now']);
    expect(draw('[https://x.dev](https://x.dev) and https://y.dev/b.', 60)).toEqual(['https://x.dev and https://y.dev/b.']);
    expect(styles('[the docs](https://x.dev/a) https://y.dev/b.')).toEqual([
      'link+underline(the docs)',
      'muted( (https://x.dev/a))',
      'link+underline(https://y.dev/b)',
    ]);
  });
});

describe('blocks', () => {
  test('headings are bold and lose their marks', () => {
    expect(draw('## What I found\n\nText')).toEqual(['What I found', '', 'Text']);
    expect(styles('## What I found')).toEqual(['heading+bold(What I found)']);
  });

  test('any number of empty lines is one empty row, and none at the ends', () => {
    expect(draw('\n\none\n\n\n\ntwo\n\n')).toEqual(['one', '', 'two']);
  });

  test('lists hang under their text', () => {
    expect(draw('- a point that is too long for one row of text\n  - inside it\n1. first\n10. tenth', 24)).toEqual([
      '• a point that is too',
      '  long for one row of',
      '  text',
      '  • inside it',
      '1. first',
      '10. tenth',
    ]);
  });

  test('tasks', () => {
    expect(draw('- [x] done\n- [ ] open')).toEqual(['✓ done', '□ open']);
  });

  test('quotes and rules', () => {
    expect(draw('> quoted text that goes on\n\n---\n\nend', 16)).toEqual(['│ quoted text', '│ that goes on', '', '─'.repeat(16), '', 'end']);
  });

  test('code keeps its spaces, and a long line wraps under itself', () => {
    expect(draw('```ts\nif (ready) {\n\n  start(now, later, muchLater)\n}\n```\nafter', 24)).toEqual([
      '  if (ready) {',
      '',
      '    start(now, later,',
      '      muchLater)',
      '  }',
      'after',
    ]);
  });

  test('a fence inside a list', () => {
    expect(draw('1. run\n   ```sh\n   npm test\n   ```\n2. wait')).toEqual(['1. run', '     npm test', '2. wait']);
  });

  test('tables line up, numbers on the right', () => {
    expect(draw('| File | Lines |\n|---|---|\n| a.ts | 12 |\n| charge.ts | 1,204 |')).toEqual([
      'File       Lines',
      '─────────  ─────',
      'a.ts          12',
      'charge.ts  1,204',
    ]);
  });

  test('a table that is too wide wraps inside its columns', () => {
    const table = '| Name | What it does |\n|---|---|\n| retry | Calls the network again when it was slow |';
    const drawn = draw(table, 26);
    expect(drawn).toEqual(['Name   What it does', '─────  ───────────────────', 'retry  Calls the network', '       again when it was', '       slow']);
    expect(Math.max(...drawn.map(textWidth))).toBeLessThanOrEqual(26);
  });

  test('a line with a bar in it is not a table', () => {
    expect(draw('use a | b here\nand more')).toEqual(['use a | b here', 'and more']);
  });
});

test('code: a few roles, and unknown languages stay plain', () => {
  const marked = (code: string, language?: string) =>
    codeLines(code, language).map(line => line.filter(({tone}) => tone).map(({text, tone}) => `${tone}(${text})`));
  expect(marked('const a = "x"; // why\nload(a)', 'ts')).toEqual([['keyword(const)', 'string("x")', 'comment(// why)'], ['function(load)']]);
  expect(marked('def go():\n  return 1', 'py')[0]).toContain('keyword(def)');
  expect(marked('const a = 1', 'nonsense')).toEqual([[]]);
  expect(codeLines('a\n\nb')).toHaveLength(3);
});

const answer = `# The payment test

I read **the whole file** first. The call to \`charge()\` in *src/pay* runs again when the network is slow, and it never counts how often it did that, so one slow reply can go on until the test times out. See [the guide](https://example.com/retries/and/other/long/paths) or https://example.com for more.

- **One retry** is enough, and here is a point that is long enough to need a second row on screen
- \`tries\` counts down
  - inside, with a stray * and a_snake_case name
1. first
2. second

\`\`\`ts
/* a comment
   over two lines */
export async function charge(cart, tries = 1) {
  const text = \`a template
over lines \${cart}\`;
  if (!res.ok && tries > 0) return charge(cart, tries - 1); // again, but only once
  return res.json();
}
\`\`\`

> Quoted, with **bold that never closes and \`code too

| File | Changed | Why |
|------|--------:|-----|
| src/pay/charge.ts | 2 | counts the tries |
| test/charge.test.ts | 14 | a slow network |

---
日本語のテキストも、絵文字 👩‍💻 も、ちゃんと折り返します。そして最後の行まで届きます。

Done. a | b is not a table.`;

describe('while it streams', () => {
  test.each([24, 46, 78])('cut at every character at %i columns: a printed row never changes, and nothing is lost', width => {
    const whole = markdownLines(answer, {width, done: true}).lines;
    const printed: Line[] = [];
    let from = 0;
    for (let length = 0; length <= answer.length; length++) {
      const {lines, settled} = markdownLines(answer.slice(0, length), {width, from, done: length === answer.length});
      expect(settled).toBeLessThanOrEqual(lines.length);
      for (const line of lines.slice(0, settled)) {
        expect(line, `row ${printed.length} at ${length}`).toEqual({...whole[printed.length], end: line.end});
        printed.push(line);
        from = line.end;
      }
    }
    expect(rows(printed)).toEqual(rows(whole));
    expect(Math.max(...rows(whole).map(textWidth))).toBeLessThanOrEqual(width);
  });

  test('it does print while a paragraph goes on, and stops at a mark that is still open', () => {
    const long = 'word '.repeat(30);
    expect(markdownLines(long, {width: 20}).settled).toBeGreaterThan(5);
    const {lines, settled} = markdownLines(`${long}**${long}`, {width: 20});
    expect(plain(lines[settled - 1]!.spans)).not.toContain('*');
    expect(lines.length - settled).toBeGreaterThan(5);
  });

  test('after a resize the rest goes on from the exact character', () => {
    const text = `${Array.from({length: 60}, (_, i) => `w${i}`).join(' ')} **${Array.from({length: 40}, (_, i) => `b${i}`).join(' ')}** end`;
    const first = markdownLines(text, {width: 30}).lines.slice(0, 5);
    const rest = markdownLines(text, {width: 17, from: first.at(-1)!.end, done: true}).lines;
    const words = [...rows(first), ...rows(rest)].join(' ').split(' ');
    expect(words).toEqual(text.replaceAll('**', '').split(' '));
    // The middle of the bold part is still bold.
    const inBold = markdownLines(text, {width: 17, from: text.indexOf('b20'), done: true}).lines[0]!;
    expect(inBold.spans[0]).toMatchObject({bold: true});
  });

  test('marks on their way are not shown', () => {
    const live = (text: string) => markdownLines(text, {width: 40}).lines.map(({spans}) => plain(spans)).join('|');
    expect(live('a **bo')).toBe('a bo');
    expect(live('a **')).toBe('a');
    expect(live('see `co')).toBe('see co');
    expect(live('see [the docs](https://x')).toBe('see the docs');
    expect(live('text\n```t')).toBe('text');
    expect(live('```ts\nconst a\n``')).toBe('  const a');
  });
});

describe('in plain words', () => {
  test('a line across is an empty row, and what is inside a list stays inside', () => {
    expect(plainMarkdown('Before\n\n---\n\nAfter')).toBe('Before\n\nAfter');
    expect(plainMarkdown('- one\n  - two\n    ```\n    code\n    ```')).toBe('- one\n  - two\n      code');
  });
});

describe('a model that repeats itself', () => {
  test.each(['**a ', '*a ', '__a ', '~~a ', '`a ', '***a ', '[a ', '_a **b '])('thousands of %j without an end', mark => {
    const text = mark.repeat(60_000 / mark.length);
    const start = performance.now();
    for (const done of [false, true]) expect(markdownLines(text, {width: 76, done}).lines.length).toBeGreaterThan(100);
    expect(performance.now() - start).toBeLessThan(1500);
  });

  test.each(['', '](x.dev)'])('a very long text of "[" with %j at its end', end => {
    const start = performance.now();
    const {lines} = markdownLines('[a '.repeat(80_000) + end, {width: 76, done: true});
    expect(performance.now() - start).toBeLessThan(1500);
    expect(lines[0]!.spans.map(({text}) => text).join('')).toMatch(/^\[a \[a/);
  });
});
