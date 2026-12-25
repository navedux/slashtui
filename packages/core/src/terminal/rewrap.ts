/**
 * Where a terminal leaves its cursor after it re-wraps the screen.
 * `text`: on the character it was on (Terminal.app, iTerm2, kitty).
 * `below`: xterm.js, so Cursor and VS Code. It skips the line the cursor is on, and moves the cursor down once for every row it adds, below it too.
 */
export type CursorRule = 'text' | 'below';

export const cursorRule = (terminal: string): CursorRule => (terminal === 'vscode' ? 'below' : 'text');

/** One line we printed: how many cells it has, and how many rows it takes. */
export interface Line {
  cells: number;
  rows: number;
}

/** Lines we printed, the way the terminal shows them now. */
export interface Shown<L extends Line = Line> {
  columns: number;
  lines: L[];
  /** The line and the cell our cursor was put on. */
  line: number;
  cell: number;
  /** Rows from the top of the first line down to the cursor. */
  above: number;
}

export const rowsFor = (cells: number, columns: number): number => Math.max(1, Math.ceil(cells / columns));
export const total = (lines: readonly Line[]): number => lines.reduce((sum, {rows}) => sum + rows, 0);

/** The same lines after the window became `columns` wide. */
export function rewrap<L extends Line>(shown: Shown<L>, columns: number, rule: CursorRule): Shown<L> {
  return rule === 'text' ? rewrapWithText(shown, columns) : rewrapBelow(shown, columns);
}

function rewrapWithText<L extends Line>(shown: Shown<L>, columns: number): Shown<L> {
  const lines = shown.lines.map(line => ({...line, rows: rowsFor(line.cells, columns)}));
  const above = total(lines.slice(0, shown.line)) + Math.floor(shown.cell / columns);
  return {...shown, columns, lines, above};
}

function rewrapBelow<L extends Line>(shown: Shown<L>, columns: number): Shown<L> {
  const lines = [...shown.lines];
  let above = shown.above;
  let top = total(lines);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    top -= line.rows;
    // Getting narrower, xterm.js moves the cursor while it goes up through the lines. Getting wider, only at the end.
    const cursor = columns < shown.columns ? above : shown.above;
    if (cursor >= top && cursor < top + line.rows) {
      lines[i] = {...line, cells: Math.min(line.cells, line.rows * columns)};
      continue;
    }
    const rows = rowsFor(line.cells, columns);
    lines[i] = {...line, rows};
    above += rows - line.rows;
  }
  return {...shown, columns, lines, above: Math.max(0, above)};
}
