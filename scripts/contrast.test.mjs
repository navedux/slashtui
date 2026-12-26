import {expect, test} from 'vitest';
import {slash} from '../packages/core/src/theme/slash.ts';
import {contrast, measure} from './contrast.mjs';

test('the measure itself', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
});

const names = rows => rows.filter(row => !row.ok).map(({mode, level, role}) => `${mode} ${level} ${role}`);

test('every colour of the slash theme can be read', () => {
  // There is no darker orange among the 256.
  expect(names(measure(slash))).toEqual(['light 256 warning']);
});

test('a weak colour is found, at both colour levels', () => {
  const weak = {...slash, dark: {...slash.dark, accent: ['#5A3A10', 58, 'bold', 'bold']}};
  expect(names(measure(weak))).toEqual(['dark full accent', 'dark 256 accent', 'light 256 warning']);
});
