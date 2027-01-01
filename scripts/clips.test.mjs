import {execFile} from 'node:child_process';
import {mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {makeTerm} from '@slashtui/core/testing';
import {beforeAll, describe, expect, test} from 'vitest';
import {rowsAsHtml, textOf} from './cells.mjs';

const paint = async text => {
  const {stdout, emulator, settle} = makeTerm(20, 3);
  stdout.write(text);
  await settle();
  return rowsAsHtml(emulator);
};
const role = i => `38;2;16;0;${i}`; // the recorder's own theme: one number per role

describe('a cell', () => {
  test('says what it means, and not its colour', async () => {
    const [row] = await paint(`\x1b[${role(0)}mquiet\x1b[0m \x1b[1;${role(2)}mloud\x1b[0m`);
    expect(row).toBe('<span class="c-muted">quiet</span> <span class="c-accent bold">loud</span>');
  });

  test('from another font keeps its own cells', async () => {
    expect((await paint('✓ 日 a'))[0]).toBe('<i>✓</i> <i class="wide">日</i> a');
  });

  test('with the side of a button is one piece, so the page can draw it, and says when it is dimmed', async () => {
    expect((await paint(`\x1b[${role(2)}m▀▀▀\x1b[0m \x1b[2;${role(0)}m▀▀\x1b[0m`))[0]).toBe('<span class="c-accent side">▀▀▀</span> <span class="c-muted dim side">▀▀</span>');
  });

  test('stays text, whatever it says', async () => {
    const [row] = await paint('a < b && "c"');
    expect(row).toBe('a &lt; b &amp;&amp; "c"');
    expect(textOf(row)).toBe('a < b && "c"');
  });

  test('with a colour nobody knows is an error, and not a hole in the page', async () => {
    await expect(paint('\x1b[38;2;18;52;86mX')).rejects.toThrow('#123456');
  });
});

describe('a recording', () => {
  const folder = mkdtempSync(join(tmpdir(), 'slashtui-clips-'));
  const read = name => JSON.parse(readFileSync(join(folder, `${name}.json`), 'utf8'));
  beforeAll(() => promisify(execFile)('node', [join(import.meta.dirname, 'clips.mjs'), '--out', folder, 'select', 'badge', 'prompt-box', 'diff-approval', 'tabs']), 60_000);

  test('is the fullest moment of a play, and knows how high it gets', () => {
    const {rows, screen} = read('select').normal;
    expect(textOf(screen[0])).toMatch(/Template/);
    expect(screen.length).toBeLessThanOrEqual(rows);
    expect(rows).toBeLessThan(14);
  });

  test('knows how high it gets on the narrowest phone, where more lines break', () => {
    const {small, narrow} = read('diff-approval');
    expect(narrow).toBe(21); // what the real one takes there, see live.test.mjs
    expect(narrow).toBeGreaterThan(small.rows);
  });

  test.each([['small', 48], ['medium', 62], ['normal', 80]])('has nothing wider than its window: %s', (width, columns) => {
    for (const name of ['select', 'badge', 'prompt-box']) for (const row of read(name)[width].screen) expect(textOf(row).length).toBeLessThanOrEqual(columns);
  });

  test('has the wide look in a card: the names of all tabs stand in a row', () => {
    expect(textOf(read('tabs').medium.screen[0]).trim().split(/ {2,}/)).toEqual(['Open 3', 'In review 1', 'Closed']);
  });

  test('comes with every state and with what a log gets', () => {
    const {states, log} = read('select');
    expect(states.map(({title}) => title)).toEqual(['A list', 'Nothing to choose']);
    expect(log).toMatchObject({out: '', code: 1});
    expect(log.err).toContain('--template');
  });
});
