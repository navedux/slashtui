import {describe, expect, test} from 'vitest';
import {activate} from '../src/theme/active.js';
import {slash} from '../src/theme/slash.js';
import {columnRows, drawDots, letterDots, resample, shade} from '../src/draw/index.js';

describe('dots', () => {
  test('each cell has two by four of them', () => {
    expect(drawDots(2, 1, () => true)).toEqual(['⣿⣿']);
    expect(drawDots(2, 1, () => false)).toEqual(['  ']);
    expect(drawDots(1, 1, (x, y) => x === 0 && y === 0)).toEqual(['⠁']);
    expect(drawDots(1, 2, (x, y) => x === 1 && y === 7)).toEqual([' ', '⢀']);
  });

  test('in plain characters a cell is full, half or empty', () => {
    expect(drawDots(3, 1, x => x < 3, true)).toEqual([`#${':'} `]);
  });
});

describe('fitting numbers into columns', () => {
  test.each([
    [[1, 2, 3, 4], 2, [2, 4]],
    [[1, 9, 1, 1, 1, 1], 3, [9, 1, 1]],
    [[1, 3], 4, [1, 1, 3, 3]],
    [[5], 3, [5, 5, 5]],
    [[], 3, [0, 0, 0]],
    [[1, Number.NaN, -4, Infinity], 4, [1, 0, 0, 0]],
    [[1, 2], 0, []],
  ])('%j in %i', (values, count, expected) => {
    expect(resample(values, count)).toEqual(expected);
  });
});

describe('columns', () => {
  test('go up in eighths', () => {
    expect(columnRows([0, 1, 4, 8, 12, 16], 2, 16)).toEqual(['    ▄█', ' ▁▄███']);
  });

  test('something small is never nothing, and too much stays inside', () => {
    expect(columnRows([0.001, 99], 1, 16)).toEqual(['▁█']);
  });

  test('all zeros, and plain characters', () => {
    expect(columnRows([0, 0], 2, 0)).toEqual(['  ', '  ']);
    expect(columnRows([0, 4, 8], 1, 8, true)).toEqual([' :#']);
  });
});

test('a shade can be read without colour', () => {
  const on = (colorLevel: 'truecolor' | 'none', unicode = true) => activate(slash, {appearance: 'dark', colorLevel, unicode, density: 'comfortable'});
  const all = (theme: ReturnType<typeof on>) => [0, 0.2, 0.5, 1].map(share => shade(theme, share));
  expect(all(on('truecolor'))).toEqual([{text: '■', tone: 'track'}, {text: '■', tone: 'accentLow'}, {text: '■', tone: 'accentMid'}, {text: '■', tone: 'accent'}]);
  expect(all(on('none')).map(({text}) => text)).toEqual(['·', '░', '▒', '█']);
  expect(all(on('none', false)).map(({text}) => text)).toEqual(['.', '-', '+', '#']);
  expect(shade(on('none'), Number.NaN).text).toBe('·');
});

describe('letters', () => {
  const show = (text: string, width: number, height: number) => {
    const {width: w, height: h, isOn} = letterDots(text, width, height);
    return Array.from({length: h}, (_, y) => Array.from({length: w}, (_, x) => (isOn(x, y) ? '#' : ' ')).join(''));
  };

  test('every sign has a shape of its own', () => {
    const signs = [...'abcdefghijklmnopqrstuvwxyz0123456789.-/!'];
    const shapes = signs.map(sign => show(sign, 24, 32).join('\n'));
    expect(shapes.filter(shape => !shape.includes('#'))).toEqual([]);
    expect(new Set(shapes).size).toBe(signs.length);
  });

  test('stay inside the space there is, however long the word', () => {
    for (const [text, width, height] of [['hello', 80, 32], ['a much longer sentence', 60, 40], ['i', 10, 4]] as const) {
      const {width: w, height: h, isOn} = letterDots(text, width, height);
      expect(w).toBeLessThanOrEqual(width);
      expect(h).toBeLessThanOrEqual(height);
      expect([isOn(-1, 0), isOn(w, 0), isOn(0, h)]).toEqual([false, false, false]);
    }
  });

  test('capitals look like small letters, and what has no shape is a space', () => {
    expect(show('Hi', 40, 24)).toEqual(show('hi', 40, 24));
    expect(() => show('日本 é', 40, 24)).not.toThrow();
    expect(letterDots('', 40, 24).width).toBe(0);
  });
});
