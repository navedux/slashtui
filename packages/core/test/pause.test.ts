import {afterEach, beforeEach, expect, test, vi} from 'vitest';
import {LiveArea} from '../src/terminal/live-area.js';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/** A live area with one row, in a window whose size and answers we decide ourselves. */
const oneRow = (cells: number) => {
  const written: string[] = [];
  const terminal = {columns: 80, rows: 24, isTTY: true, write: (data: string) => written.push(data)};
  const area = new LiveArea(terminal as never, terminal as never, 'text', () => terminal.columns);
  for (const part of ['\x1b[?2026h', 'x'.repeat(cells), '\x1b[?2026l']) area.stdout.write(part);
  written.length = 0;
  return {
    area,
    resize: (columns: number) => { terminal.columns = columns; area.resized(); },
    redraws: () => written.filter(data => data.includes('\x1b[J')).length,
  };
};

// When a row is exactly as wide as the window, one more column wraps it. A redraw that's on its way then erases one row too few, so we make sure that the drag is over.
test('waits longer after a pause when the next column would wrap a row', () => {
  const {area, resize, redraws} = oneRow(78);
  resize(62);
  // The row arrived when the window was already narrower, so the terminal cut it at 62 cells. We believed it had wrapped.
  area.answer(24, 62);
  area.answer(24, 62);
  vi.advanceTimersByTime(140);
  expect(redraws()).toBe(0);
  vi.advanceTimersByTime(20);
  expect(redraws()).toBe(1);
  area.close();
});

test('and only briefly when it would not', () => {
  const {area, resize, redraws} = oneRow(78);
  area.answer(24, 80);
  resize(62);
  area.answer(24, 62);
  vi.advanceTimersByTime(40);
  expect(redraws()).toBe(0);
  vi.advanceTimersByTime(20);
  expect(redraws()).toBe(1);
  area.close();
});
