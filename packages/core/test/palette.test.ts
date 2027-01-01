import {describe, expect, test} from 'vitest';
import {activate, type Surface} from '../src/theme/active.js';
import {defineTheme, type Theme} from '../src/theme/define.js';
import {contrast, near256} from '../src/theme/palette.js';
import {slash, spinners} from '../src/theme/slash.js';

const dark: Surface = {appearance: 'dark', colorLevel: 'truecolor', unicode: true, density: 'comfortable'};
const light: Surface = {...dark, appearance: 'light'};
const full = (theme: Theme, mode: 'dark' | 'light', role: keyof Theme['dark']) => theme[mode][role][0] as string;

const night = {background: '#1A1B26', text: '#C0CAF5', muted: '#A9B1D6', subtle: '#7A83A8', accent: '#7AA2F7', success: '#9ECE6A', warning: '#E0AF68', danger: '#F7768E', info: '#7DCFFF', keyword: '#BB9AF7', string: '#9ECE6A'} as const;

test('slash has no colour of its own: its accent is the ink of the window, and its shades are greys', () => {
  for (const mode of ['dark', 'light'] as const) {
    expect(full(slash, mode, 'accentBand')).toBe(slash.window[mode].text);
    for (const role of ['accent', 'accentLow', 'accentMid', 'accentBand', 'onAccent', 'track'] as const) {
      const [r, g, b] = [1, 3, 5].map(at => Number.parseInt(full(slash, mode, role).slice(at, at + 2), 16));
      expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!), `${mode} ${role}`).toBeLessThanOrEqual(4);
    }
    // The steps of a chart, from empty to full: each one can be told from the one before.
    const steps = (['track', 'accentLow', 'accentMid', 'accentBand'] as const).map(role => full(slash, mode, role));
    for (const [i, step] of steps.slice(1).entries()) expect(contrast(step, steps[i]!), `${mode} step ${i + 1}`).toBeGreaterThan(1.5);
  }
});

describe('one accent is one line', () => {
  test('it changes everything that has the accent, and nothing else', () => {
    const mine = defineTheme({name: 'mine', accent: '#5B9DFF'});
    const changed = Object.keys(slash.dark).filter(role => JSON.stringify(mine.dark[role as 'text']) !== JSON.stringify(slash.dark[role as 'text']));
    expect(changed).toEqual(['accent', 'accentLow', 'accentMid', 'accentBand', 'onAccent'].filter(role => changed.includes(role)));
    expect(changed).toEqual(expect.arrayContaining(['accent', 'accentLow', 'accentMid', 'accentBand']));
    expect(full(mine, 'dark', 'accentBand')).toBe('#5B9DFF');
  });

  test.each(['#FFD21F', '#000000', '#FFFFFF', '#0000FF', '#FF5A52', '#808080'])('%s can be read as text, and has readable words on it', accent => {
    const mine = defineTheme({name: 'mine', accent: accent as `#${string}`});
    for (const mode of ['dark', 'light'] as const) {
      expect(contrast(full(mine, mode, 'accent'), mine.window[mode].background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(full(mine, mode, 'onAccent'), full(mine, mode, 'accentBand'))).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('something that is no colour says so', () => {
    expect(() => defineTheme({name: 'mine', accent: 'blue' as never})).toThrow('accent: "blue" is not a colour like "#FF5C00".');
    expect(() => defineTheme({name: 'mine', palette: {...night, info: '#fff' as never}})).toThrow('palette.info: "#fff" is not a colour like "#FF5C00".');
  });
});

describe('a palette is a whole theme', () => {
  const theme = defineTheme({name: 'night', palette: night});
  test('it goes to the side its background is on, and the other side stays', () => {
    expect(full(theme, 'dark', 'keyword')).toBe('#BB9AF7');
    expect(theme.window.dark).toEqual({background: '#1A1B26', text: '#C0CAF5'});
    expect(theme.light).toEqual(slash.light);
    expect(defineTheme({name: 'day', palette: {...night, background: '#FFFFFF'}}).dark).toEqual(slash.dark);
  });
  test('body text stays the terminal\'s own', () => {
    expect(activate(theme, dark).style('default')).toEqual({});
  });
  test('it has a number for terminals with 256 colours', () => {
    expect(near256('#FF0000')).toBe(196);
    expect(near256('#808080')).toBe(244);
    expect(theme.dark.accent[1]).toBe(111);
  });
});

test('extends takes the rest from another theme', () => {
  const base = defineTheme({name: 'night', palette: night, border: 'double'});
  const mine = defineTheme({name: 'mine', extends: base, accent: '#FF5A52', spinner: 'bars'});
  expect(full(mine, 'dark', 'success')).toBe('#9ECE6A');
  expect([mine.border, mine.spinner]).toEqual(['double', spinners.bars]);
  expect(() => defineTheme({name: 'mine', spinner: 'stars' as never})).toThrow('"stars" is not a spinner. Use square, dots, bars, corner or pulse.');
});

describe('the bright band', () => {
  test('it brings its own text colour, and an edge for what is drawn next to it', () => {
    const {style, edge} = activate(slash, dark);
    expect(style('default', 'accent')).toEqual({backgroundColor: '#F4F4F2', color: '#101010'});
    expect(edge('accent')).toEqual({color: '#F4F4F2'});
    expect(activate(slash, light).edge('accent')).toEqual({color: '#1A1A1A'});
  });
  test.each(['ansi16', 'none'] as const)('at %s there is no edge, and it is inverse', colorLevel => {
    const {style, edge} = activate(slash, {...dark, colorLevel});
    expect(edge('accent')).toBeUndefined();
    expect(style('default', 'accent')).toEqual({bold: true, inverse: true});
  });
});
