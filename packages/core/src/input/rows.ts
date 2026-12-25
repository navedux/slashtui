import {useScreen} from '../app/screen.js';
import {useFocusable} from '../keys/hooks.js';
import {useList} from './list.js';

export interface RowsOptions {
  length: number;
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

/** A pointer over rows that only have a place, like those of a table. */
export function useRows({length, at, onMove, onPick, visibleCount = 15, autoFocus}: RowsOptions): Rows {
  const {rows: windowRows} = useScreen();
  const isStill = !onPick;
  const {focused, target} = useFocusable({disabled: isStill || length === 0, autoFocus});
  const list = useList({
    rows: Array.from({length}, (_, index) => ({id: String(index), index})),
    at: at === undefined ? undefined : String(at),
    onMove: ({index}) => onMove?.(index),
    onPick: ({index}) => onPick?.(index),
    // Around it: the column names, the status row, and the one row a terminal needs.
    height: isStill ? length : Math.min(visibleCount, windowRows - 4),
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
