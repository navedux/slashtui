import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {expect, test} from 'vitest';
import {contrast} from '../../core/src/theme/palette.js';
import {themes} from '../src/themes.js';

const folder = join(import.meta.dirname, '../../../registry/themes');

test('every theme file is a theme in the registry, and in the demo', () => {
  const items = (JSON.parse(readFileSync(join(folder, 'registry.json'), 'utf8')) as {items: {name: string}[]}).items;
  const files = readdirSync(folder).filter(file => file.endsWith('.ts')).map(file => file.slice(0, -3));
  expect(items.map(({name}) => name)).toEqual(themes.map(({name}) => `theme-${name}`));
  expect(files.toSorted()).toEqual(themes.map(({name}) => name).toSorted());
});

test.each(themes.map(theme => [theme.name, theme] as const))('%s can be read in the window it was made for', (_, theme) => {
  for (const mode of ['dark', 'light'] as const) {
    for (const [role, [color]] of Object.entries(theme[mode])) {
      if (typeof color !== 'string' || !color.startsWith('#') || /Band$|Word$|^on|^track$|^accentLow$|^accentMid$/.test(role)) continue;
      expect(contrast(color, theme.window[mode].background), `${mode} ${role}`).toBeGreaterThanOrEqual(role === 'subtle' ? 3 : 4.5);
    }
  }
});
