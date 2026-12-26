import {useScreen} from '../app/screen.js';
import {useFocusable} from '../keys/hooks.js';
import {useList} from './list.js';

export interface RowsOptions<Row extends object> {
  rows: readonly Row[];
  /** What stays the same about a row when the data is new. The pointer follows it. Without it, it follows the object itself. */
  rowId?(row: Row): string;
  /** The app keeps the pointer. */
  at?: number;
  onMove?(index: number): void;
  /** Enter. Without it there is no pointer, and every row shows. */
  onPick?(index: number): void;
  /** Rows to show at once. A low window shows fewer. */
  visibleCount?: number;
  autoFocus?: boolean;
}

export interface Rows {
  focused: boolean;
  rows: {index: number; focused: boolean}[];
  above: number;
  below: number;
}

const names = new WeakMap<object, string>();
let lastName = 0;
/** The same object is always the same row. */
function nameOf(row: object): string {
  if (!names.has(row)) names.set(row, String(++lastName));
  return names.get(row)!;
}

/** A pointer over rows without names of their own, like those of a table. */
export function useRows<Row extends object>({rows, rowId = nameOf, at, onMove, onPick, visibleCount = 15, autoFocus}: RowsOptions<Row>): Rows {
  const {rows: windowRows} = useScreen();
  const isStill = !onPick;
  const {focused, target} = useFocusable({disabled: isStill || rows.length === 0, autoFocus});
  const list = useList({
    rows: rows.map((row, index) => ({id: isStill ? '' : rowId(row), index})),
    at: at === undefined || !rows[at] ? undefined : rowId(rows[at]),
    onMove: ({index}) => onMove?.(index),
    onPick: ({index}) => onPick?.(index),
    // Around it: the column names, the status row, and the one row a terminal needs.
    height: isStill ? rows.length : Math.min(visibleCount, windowRows - 4),
    target,
    active: !isStill,
  });
  return {
    focused,
    rows: list.rows.map(({row: {index}, focused: isAt}) => ({index, focused: isAt && !isStill})),
    above: list.above,
    below: list.below,
  };
}
