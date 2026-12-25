import {textWidth, type ColorLevel} from '@slashtui/core';
import {openApp} from '@slashtui/core/testing';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';
import type {States} from '../states/kit.js';

process.setMaxListeners(0);

const folder = join(import.meta.dirname, '../states');
const parts = await Promise.all(
  readdirSync(folder)
    .filter(file => file.endsWith('.tsx') && file !== 'kit.tsx')
    .map(async file => ({part: file.slice(0, -4), ...((await import(join(folder, file))) as {states: States})})),
);
const all = parts.flatMap(({part, states}) => Object.entries(states).map(([name, state]) => ({part, name, state})));
const conditions: {condition: string; color?: ColorLevel; ascii?: boolean; density?: 'compact'; size: [number, number]}[] = [
  {condition: '80 columns', size: [80, 40]},
  {condition: '120 columns', size: [120, 40]},
  {condition: '48 columns, 16 colours', size: [48, 40], color: 'ansi16'},
  {condition: '40 columns, no colour, plain characters, compact', size: [40, 40], color: 'none', ascii: true, density: 'compact'},
];

/** Rows whose frame isn't straight: a side that is missing, or stands somewhere else than the corner above it. */
function crooked(rows: string[]): string[] {
  const bad: string[] = [];
  let edges: [left: number, right: number] | undefined;
  for (const row of rows) {
    const cells = Array.from(row).flatMap(character => [character, ...Array<string>(Math.max(0, textWidth(character) - 1)).fill('')]);
    const top = [cells.indexOf('╭'), cells.lastIndexOf('╮')];
    if (top[0] !== -1) edges = [top[0]!, top[1]!];
    if (!edges) continue;
    const [left, right] = edges;
    const isStraight = '╭│╰┏┃┗+|'.includes(cells[left] || '?') && '╮│╯┓┃┛+|'.includes(cells[right] || '?');
    if (!isStraight) bad.push(row);
    if (cells[left] === '╰') edges = undefined;
  }
  return bad;
}

describe.concurrent.each(conditions)('$condition', ({size, color, ascii, density}) => {
  test.concurrent.each(all)('$part: $name', async ({state}) => {
    const app = await openApp(state.app, {size, color, ascii, density, env: {COLORTERM: 'truecolor'}});
    await app.press(...(state.press ?? []), 60);
    const text = app.text();
    const rows = text.split('\n');
    await app.stop();

    expect(rows.some(row => row.trim()), 'something is drawn').toBe(true);
    // Two cells on the right always stay free.
    expect(rows.filter(row => textWidth(row) > size[0] - 2)).toEqual([]);
    expect(crooked(rows)).toEqual([]);
    if (ascii) expect(text.replaceAll(/[\n\x20-\x7e]/g, '')).toBe('');
    if (color === 'none') expect(app.bytes()).not.toMatch(/\x1b\[(?:3[0-8]|4[0-8]|9\d|10\d)[\d;]*m/);
  });
});

