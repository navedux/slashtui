import {slash} from '@slashtui/core';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expect, test} from 'vitest';
import {theme as highContrast} from '../themes/high-contrast.js';
import {theme as slashFile} from '../themes/slash.js';
import {theme as tokyoNight} from '../themes/tokyo-night.js';

const source = (name: string) => readFileSync(join(import.meta.dirname, `../themes/${name}.ts`), 'utf8');

test('the slash file gives exactly the theme core has built in', () => {
  expect(slashFile).toEqual(slash);
});

test.each([['slash', ['dark', 'light']], ['high-contrast', ['dark', 'light']], ['tokyo-night', ['dark']]])('%s writes out every role, so a designer sees all of them', (name, modes) => {
  const text = source(name);
  for (const mode of modes) {
    const [, block = ''] = text.split(`  ${mode}: {`);
    const roles = [...block.split('\n  },')[0]!.matchAll(/^ {4}(\w+): +\[/gm)].map(([, role]) => role);
    expect(roles).toEqual(Object.keys(slash.dark));
  }
});

test('high contrast uses only the 16 standard colours, which are the person\'s own', () => {
  for (const row of [...Object.values(highContrast.dark), ...Object.values(highContrast.light)]) {
    for (const value of row.slice(0, 2)) expect(typeof value === 'number' ? value < 16 : value === null || /^(plain|bold|dim|underline|inverse|bold inverse)$/.test(String(value)), String(value)).toBe(true);
  }
});

test('names', () => {
  expect([slashFile, tokyoNight, highContrast].map(({name}) => name)).toEqual(['slash', 'tokyo-night', 'high-contrast']);
});
