import {expect, test} from 'vitest';
import {slash} from '../packages/core/src/theme/slash.ts';
import {contrast, measure} from './contrast.mjs';

test('the measure itself', () => {
  expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  expect(contrast('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
});

test('every colour of the slash theme can be read', () => {
  expect(measure(slash).filter(row => !row.ok)).toEqual([]);
});

test('a weak colour is found, at both colour levels', () => {
  const weak = {...slash, dark: {...slash.dark, accent: ['#5A3A10', 58, 'bold', 'bold']}};
  expect(measure(weak).filter(row => !row.ok).map(row => `${row.role} ${row.level}`)).toEqual(['accent full', 'accent 256']);
});
