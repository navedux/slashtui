import {defineTheme} from '@slashtui/core';
import {expect} from 'vitest';
import {theme as highContrast} from '../themes/high-contrast.js';
import {theme as tokyoNight} from '../themes/tokyo-night.js';
import {grid, spins} from './grid.js';

const size: [number, number] = [80, 60];
const full = /\x1b\[[34]8;2;/;
const of256 = /\x1b\[[34]8;5;(\d+)/g;

grid('256 colours', {size, color: 'ansi256'}, (_text, bytes) => expect(bytes).not.toMatch(full));
grid('16 colours', {size, color: 'ansi16'}, (_text, bytes) => {
  expect(bytes).not.toMatch(full);
  expect(bytes).not.toMatch(of256);
});
grid('compact', {size, density: 'compact'});
grid('nothing moves', {size, reducedMotion: true, theme: defineTheme({name: 'dots', spinner: 'dots'})}, text => expect(text).not.toMatch(spins));
grid('a bar instead of a frame', {size, theme: defineTheme({name: 'bar', border: 'bar'})}, text => expect(text).not.toMatch(/[╭╮╰╯]/));
grid('tokyo-night', {size, theme: tokyoNight});
grid('high-contrast, on a light background', {size, theme: highContrast, appearance: 'light'}, (_text, bytes) => {
  expect(bytes).not.toMatch(full);
  for (const [, index] of bytes.matchAll(of256)) expect(Number(index)).toBeLessThan(16);
  // The block around what waits for someone ends where the words end. Under them, a line stays a line.
  const blocks = [...bytes.matchAll(/\x1b\[7m(.*?)\x1b\[27m/gs)].map(([, block = '']) => block.replaceAll(/\x1b\[[\d;]*m/g, ''));
  expect(blocks.filter(block => /^\s{2}|\s{2}$|━/.test(block))).toEqual([]);
});
