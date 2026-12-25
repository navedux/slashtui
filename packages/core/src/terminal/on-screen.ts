import {rewrap, rowsFor, total, type CursorRule, type Line, type Shown} from './rewrap.js';

/** Something for history: new history from Ink, or a console line. */
export interface Print {
  stream: NodeJS.WriteStream;
  text: string;
}

export interface OurLine extends Line {
  /** There when the line is history, so it has to come back after we erase it. */
  print?: Print;
  /** Part of it is gone from the screen. */
  cut?: boolean;
}

export interface Size {
  columns: number;
  rows: number;
}

/** What we know to be on screen, from the first line that is still ours down to the end of the live area. */
export interface OnScreen extends Shown<OurLine> {
  /** Height of the window. */
  height: number;
  /** The row in the window where our first line starts. Below zero when it has left at the top. */
  top: number;
}

export interface Drawing {
  /** How far up we went before erasing. */
  up: number;
  history: OurLine[];
  /** Cells in each row of the frame. These never wrap. */
  frame: number[];
  cursor: {row: number; column: number};
}

/** What the screen looks like once the terminal got `drawing`. If a row had wrapped before that, we erased too little, and what is left stays on top. */
export function drawOn(shown: OnScreen, {up, history, frame, cursor}: Drawing): OnScreen {
  const lines: OurLine[] = [];
  const again = new Set(history.map(({print}) => print));
  let left = Math.max(0, shown.above - up);
  for (const line of shown.lines) {
    if (left === 0) break;
    const rows = Math.min(line.rows, left);
    // This drawing prints the same line again below, so the one we didn't erase is only in the way.
    const print = again.has(line.print) ? undefined : line.print;
    const isWhole = rows === line.rows;
    lines.push(isWhole ? {...line, print} : {...line, print, rows, cells: rows * shown.columns, cut: true});
    left -= rows;
  }
  lines.push(...history.map(line => ({...line, rows: rowsFor(line.cells, shown.columns)})));
  const line = lines.length + cursor.row;
  lines.push(...frame.map(cells => ({cells: Math.min(cells, shown.columns), rows: 1})));
  return {
    ...shown,
    lines,
    line,
    cell: cursor.column,
    above: total(lines.slice(0, line)),
    top: Math.min(shown.top, shown.height - total(lines)),
  };
}

/** The window has a new size. Without a rule nothing wraps: that's how full screen works. */
export function resizeOn(shown: OnScreen, {columns, rows}: Size, rule: CursorRule | undefined): OnScreen {
  const next = rule ? {...shown, ...rewrap(shown, columns, rule)} : {...shown, columns};
  const added = total(next.lines) - total(shown.lines);
  return {...next, height: rows, top: Math.min(shown.top - added, rows - total(next.lines))};
}

/** Leave out the first lines, for as long as `gone` says so. */
export function dropWhile(shown: OnScreen, gone: (line: OurLine, top: number, index: number) => boolean): OnScreen {
  let {top} = shown;
  let count = 0;
  while (count < shown.line && gone(shown.lines[count]!, top, count)) {
    top += shown.lines[count]!.rows;
    count++;
  }
  return {
    ...shown,
    lines: shown.lines.slice(count),
    line: shown.line - count,
    above: shown.above - (top - shown.top),
    top,
  };
}

/** In a window that hasn't scrolled yet, xterm.js drops our last rows to make room for the ones it adds, and what is left of the last line belongs to the line before it. */
export function cutAtBottom(shown: OnScreen): OnScreen {
  const lines = [...shown.lines];
  let extra = shown.top + total(lines) - shown.height;
  while (extra > 0 && lines.length > 1) {
    const last = lines.pop()!;
    const left = last.rows - extra;
    extra = -left;
    if (left <= 0) continue;
    const before = lines.pop()!;
    lines.push({...before, cells: before.cells + left * shown.columns, rows: before.rows + left});
  }
  return {...shown, lines, line: Math.min(shown.line, lines.length - 1)};
}
