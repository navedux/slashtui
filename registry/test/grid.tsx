import {splitCharacters, textWidth} from '@slashtui/core';
import {openApp, runAsLog, type OpenOptions} from '@slashtui/core/testing';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';
import type {States} from '../states/kit.js';
import {pointed} from './pointed.js';

process.setMaxListeners(0);

const folder = join(import.meta.dirname, '../states');
const files = readdirSync(folder).filter(file => file.endsWith('.tsx') && file !== 'kit.tsx');
/** Every state of every part. */
export const all = (await Promise.all(files.map(async file => (await import(join(folder, file))) as {states: States}))).flatMap(({states}) =>
  Object.entries(states).map(([name, state]) => ({name, state, part: state.part})),
);

/** Rows whose frame isn't straight: a side that is missing, or stands somewhere else than the corner above it. */
export function crooked(rows: string[]): string[] {
  const bad: string[] = [];
  let edges: [left: number, right: number] | undefined;
  for (const row of rows) {
    const cells = splitCharacters(row).flatMap(character => [character, ...Array<string>(Math.max(0, textWidth(character) - 1)).fill('')]);
    const top = [cells.indexOf('╭'), cells.lastIndexOf('╮')];
    if (top[0] !== -1) edges = [top[0]!, top[1]!];
    if (!edges) continue;
    const [left, right] = edges;
    const isStraight = '╭│╰'.includes(cells[left] || '?') && '╮│╯'.includes(cells[right] || '?');
    if (!isStraight) bad.push(row);
    if (cells[left] === '╰') edges = undefined;
  }
  return bad;
}

/** Opens every state in one kind of terminal. It checks rules, not pictures. */
export function grid(name: string, options: OpenOptions & {size: [number, number]}, check?: (text: string, bytes: string) => void): void {
  describe.concurrent(name, () => {
    test.concurrent.each(all)('$part: $name', async ({state}) => {
      const app = await openApp(state.app, {env: {COLORTERM: 'truecolor'}, ...options, size: [options.size[0], state.rows ?? options.size[1]]});
      await app.press(...(state.press ?? []), 60);
      const [text, bytes] = [app.text(), app.bytes()];
      const rows = text.split('\n');
      const now = pointed(app);
      await app.stop();
      expect(rows.some(row => row.trim()), 'something is drawn').toBe(true);
      // Two cells on the right always stay free.
      expect(rows.filter(row => textWidth(row) > options.size[0] - 2)).toEqual([]);
      expect(crooked(rows)).toEqual([]);
      const flat = `${text}\n${now}`.replaceAll(/[│┃|\s]+/g, ' ');
      const keeps = (options.env?.SLASHTUI_SCREEN_READER && state.spoken) || state.keeps || [];
      for (const words of keeps) expect(flat).toContain((options.ascii ? words.replace('❯', '>') : words).replaceAll(/[│|\s]+/g, ' '));
      if (options.ascii && !state.foreign) expect(text.replaceAll(/[\n\x20-\x7e]/g, '')).toBe('');
      if (options.color === 'none') expect(bytes).not.toMatch(/\x1b\[(?:3[0-8]|4[0-8]|9\d|10\d)[\d;]*m/);
      check?.(text, bytes);
    });
  });
}

/** A spinner stands alone. The same signs next to each other are a drawing. */
export const spins = /(?<![\u2800-\u28ff])[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏](?![\u2800-\u28ff])/;

/** What moves, held still: spinners, and seconds that count. */
export const still = (text: string) =>
  text
    .split('\n')
    .map(row => {
      const moves = spins.test(row) || /Working|Thinking/.test(row);
      return moves ? row.replace(spins, '⠋').replace(/(?<![\d.])\d+s\b/, seconds => `${'#'.repeat(seconds.length - 1)}s`) : row;
    })
    .join('\n')
    .trimEnd() + '\n';

export const asLog = (state: (typeof all)[number]['state']) => runAsLog(state.app, {ms: 60});
