import {execFile} from 'node:child_process';
import {mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {makeTerm} from '@slashtui/core/testing';
import {beforeAll, describe, expect, test} from 'vitest';
import {rowsAsHtml, screenAt, textOf} from './cells.mjs';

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
  // It also compares the end of each one with the screen of the emulator, and stops when they differ.
  beforeAll(() => promisify(execFile)('node', [join(import.meta.dirname, 'clips.mjs'), '--out', folder, 'select', 'badge', 'prompt-box']), 60_000);

  test('goes from the open question to the answer', () => {
    const clip = read('select-80');
    expect(clip.frames[0][0]).toBe(0);
    const screens = clip.frames.map((_, i) => screenAt(clip, i).map(textOf));
    expect(screens[0][0]).toMatch(/^╭ Template ─+╮$/);
    expect(screens.at(-1)[0]).toBe('✓ Template  Command line tool');
  });

  test('stands still on its fullest screen, and is as high as it has to be', () => {
    const clip = read('select-80');
    const still = screenAt(clip, clip.still).map(textOf);
    expect(still[0]).toMatch(/^╭ Template/);
    expect(still.length).toBe(clip.rows);
    expect(clip.rows).toBeLessThan(14);
  });

  test('stands still on a moment the play waits at, and not between two of them', () => {
    const {frames, still} = read('prompt-box-80');
    expect(frames[still + 1][0] - frames[still][0]).toBeGreaterThan(300);
  });

  test.each([48, 80, 120])('has nothing wider than its %i columns', columns => {
    const clip = read(`select-${columns}`);
    expect(clip.columns).toBe(columns);
    for (const row of clip.text) expect(textOf(row).length).toBeLessThanOrEqual(columns);
  });

  test('of something that never changes is one picture', () => {
    expect(read('badge-80').frames.length).toBe(1);
  });

  test('comes with every state and with what a log gets', () => {
    const {states, log} = read('select');
    expect(states.map(({title}) => title)).toEqual(['A list', 'Nothing to choose']);
    expect(log).toMatchObject({out: '', code: 1});
    expect(log.err).toContain('--template');
  });
});
