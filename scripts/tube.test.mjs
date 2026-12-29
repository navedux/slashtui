import {expect, test} from 'vitest';
import {drawPicture, found, layoutOf, rowAt} from '../apps/docs/site/tube.js';

const commands = ['theme', 'surprise', 'copy', 'charts'].map(name => ({name, text: `what ${name} does`}));
const parts = [
  {name: 'spinner', text: 'motion', words: 'spinner motion loading animation'},
  {name: 'line-chart', text: 'charts', words: 'line chart charts graph'},
  {name: 'choice-chart', text: 'charts', words: 'choice chart charts'},
];
const names = asked => found(asked, commands, parts).map(({name}) => name);

test('an empty prompt has no menu, and a slash shows every command', () => {
  expect(names('')).toEqual([]);
  expect(names('  ')).toEqual([]);
  expect(names('/')).toEqual(['theme', 'surprise', 'copy', 'charts']);
});

test('letters find commands first and then parts, with or without the slash', () => {
  expect(names('/ch')).toEqual(['charts', 'choice-chart', 'line-chart']);
  expect(names('CH ')).toEqual(['charts', 'choice-chart', 'line-chart']);
  expect(names('/loading')).toEqual(['spinner']);
  expect(names('/nothing like it')).toEqual([]);
});

test('there are never more rows than the screen has room for', () => {
  const many = Array.from({length: 30}, (_, i) => ({name: `chart-${i}`, text: '', words: 'chart'}));
  expect(found('/chart', commands, many)).toHaveLength(7);
});

test('a finger has room to pick one row', () => {
  expect(layoutOf(342, 270).row).toBeGreaterThanOrEqual(28);
});

test.each([[1200, 430], [612, 219], [342, 270]])('on a glass of %i by %i everything stays on it, also with the longest menu', (width, height) => {
  const at = layoutOf(width, height);
  expect(at.command).toBeGreaterThan(at.font);
  expect(at.prompt).toBeLessThan(height - at.font);
  const last = at.prompt + 7 * at.row - at.scrollFor(7);
  expect(last).toBeLessThan(height - at.font * 0.8);
  // With a menu open the prompt stands where the first line was, however long the menu is. So nothing jumps while someone types.
  for (const rows of [1, 4, 7]) expect(at.prompt - at.scrollFor(rows)).toBeCloseTo(at.command);
  expect(at.scrollFor(0)).toBe(0);
});

test('a pointer finds the row it is on, although the glass is round', () => {
  const at = layoutOf(1200, 430);
  const middle = row => at.prompt + (row + 1) * at.row - at.scrollFor(5);
  for (let row = 0; row < 5; row++) expect(rowAt(at, 5, 600, middle(row))).toBe(row);
  expect(rowAt(at, 5, 600, at.prompt - at.scrollFor(5))).toBe(-1);
  expect(rowAt(at, 5, 600, 10)).toBe(-1);
  // Near the edge the picture is pressed towards the middle, so a row at the top stands lower there than it was drawn.
  expect(rowAt(at, 5, 60, middle(0) + 14)).toBe(0);
  expect(rowAt(at, 0, 600, middle(0))).toBe(-1);
});

test.each([[1200, 430], [342, 270]])('on a glass of %i by %i an open menu clears the screen, so no piece of the name stays above the prompt', (width, height) => {
  const at = layoutOf(width, height);
  const highest = menu => {
    let moved = 0;
    const inked = [];
    const ink = y => inked.push(y + moved);
    const pen = {save() {}, restore() {}, strokeRect() {}, translate: (_, y) => (moved = y), fillText: (_, __, y) => ink(y), fillRect: (_, y) => ink(y)};
    drawPicture(pen, at, {typed: 12, rows: 10, hasPrompt: true, value: '/', caret: 1, isLit: true, hasKeys: true, hint: '', menu, chosen: 0});
    return Math.min(...inked.slice(1));
  };
  expect(highest([])).toBeLessThan(at.name.top + at.name.high / 2);
  expect(highest([{name: 'theme', text: ''}])).toBeGreaterThan(at.command - at.font);
});
