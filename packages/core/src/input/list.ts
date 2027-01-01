import {useLayoutEffect, useState} from 'react';
import {useLayer} from '../keys/hooks.js';
import type {KeyPress} from '../keys/press.js';
import type {KeyBinding, Scope, Target} from '../keys/router.js';
import {useStore} from '../store.js';
import {textWidth} from '../text/width.js';
import {edit, editKeys, emptyDraft, insert, plainInput, type Draft, type EditCommand} from './draft.js';

export interface ListRow {
  id: string;
  /** The pointer skips it. */
  disabled?: boolean;
  /** The name of a group. "3 more" doesn't count it. */
  heading?: string;
}

export interface ListOptions<Row extends ListRow> {
  /** A function is asked again at every key, for rows that keys change. */
  rows: readonly Row[] | (() => readonly Row[]);
  /** The app keeps the pointer itself. */
  at?: string;
  /** Where the pointer starts. */
  start?: string;
  onMove?(row: Row): void;
  /** Enter. */
  onPick?(row: Row): void;
  /** Esc. A search is cleared first. */
  onCancel?(): void;
  /** Esc and ctrl+c close it at once, also in the middle of a search. */
  closes?: boolean;
  /** Rows to show at once, with "3 more" counted in. At least 3. */
  height: number;
  /** After the last row comes the first. */
  loop?: boolean;
  /** Typing searches. Gives back what matches, the best first. */
  search?(rows: readonly Row[], query: string): readonly Row[];
  /** What Enter does, for the hints. */
  action?: string;
  target: Target;
  /** Another scope than the one around it. */
  scope?: Scope;
  active?: boolean;
  /** Keys of its own, like space to mark one. */
  more?: readonly KeyBinding[];
  onMore?(command: string, row: Row | undefined, press: KeyPress): void;
  /** Where the pointer goes when its row is gone. Without it, to the row that took its place. */
  standIn?(id: string): string | undefined;
}

export interface List<Row extends ListRow> {
  /** The ones in view. */
  rows: {row: Row; focused: boolean}[];
  /** How many are out of view, without the names of groups. */
  above: number;
  below: number;
  /** How many there are, or how many match. */
  total: number;
  /** The row under the pointer. */
  current: Row | undefined;
  /** What someone searches for, and where the cursor is. */
  query: {text: string; x: number} | undefined;
  /** Puts the pointer on a row. */
  moveTo(id: string | undefined): void;
  /** Back to the first row, and nothing searched for. */
  startOver(): void;
}

type Command = 'up' | 'down' | 'pageUp' | 'pageDown' | 'first' | 'last' | 'number' | 'pick' | 'clear' | 'cancel';

/** The one at `index`, or the next one the pointer can be on. */
function nearest(rows: readonly ListRow[], index: number): number {
  const after = rows.findIndex((row, i) => i >= index && !row.disabled);
  return after !== -1 ? after : rows.findLastIndex((row, i) => i < index && !row.disabled);
}

/**
 * A window onto a list that always takes the same rows. Its first and last row turn into "4 more" when there is more,
 * so what's below the list never moves. That row stands for two or more, because it could show a single one.
 */
export function windowOf(length: number, at: number, height: number, lastTop: number): {top: number; from: number; to: number} {
  if (length <= height) return {top: 0, from: 0, to: length};
  let top = Math.min(lastTop, length - height);
  const first = top > 0 ? top + 1 : 0;
  const last = top + height < length ? top + height - 2 : length - 1;
  if (at < first) top = Math.max(0, at - 1);
  else if (at > last) top = Math.min(length - height, at - height + 2);
  return {top, from: top > 0 ? top + 1 : 0, to: top + height < length ? top + height - 1 : length};
}

const countOf = (rows: readonly ListRow[]) => rows.filter(({heading}) => heading === undefined).length;

/** A list with a pointer, for everything that has one. */
export function useList<Row extends ListRow>(options: ListOptions<Row>): List<Row> {
  const {at, loop = false, search, action = 'confirm', target, active = true, more = [], closes = false, onMove, onPick, onCancel, onMore} = options;
  const height = Math.max(3, options.height);
  const [state, store] = useStore((): {query: Draft; at: string | undefined; index: number} => ({query: emptyDraft, at: at ?? options.start, index: 0}));

  const rowsNow = () => {
    const all = typeof options.rows === 'function' ? options.rows() : options.rows;
    const query = store.get().query.text.trim();
    return search && query ? search(all, query) : all;
  };
  /** -1 when there's nothing the pointer can be on. When its row is gone, it goes to the one that took its place. */
  const indexIn = (rows: readonly Row[]) => {
    const {at: id, index} = store.get();
    // Two rows can have the same id. The place says which of them it is.
    const placeOf = (one: string | undefined) => (rows[index]?.id === one ? index : rows.findIndex(row => row.id === one));
    const found = placeOf(id);
    const other = found === -1 && id !== undefined ? placeOf(options.standIn?.(id)) : found;
    return nearest(rows, other === -1 ? index : other);
  };
  const point = (rows: readonly Row[], index: number) => {
    const row = rows[index];
    if (!row || (row.id === store.get().at && index === store.get().index)) return;
    store.patch({at: row.id, index});
    onMove?.(row);
  };
  const step = (by: 1 | -1) => {
    const rows = rowsNow();
    let next = indexIn(rows);
    if (next === -1) return;
    do next = loop ? (next + by + rows.length) % rows.length : next + by;
    while (rows[next]?.disabled);
    point(rows, next);
  };
  const jump = (to: number) => {
    const rows = rowsNow();
    point(rows, nearest(rows, Math.max(0, Math.min(rows.length - 1, to))));
  };
  const find = (query: Draft) => {
    const isNew = query.text !== store.get().query.text;
    const before = store.get().at;
    store.patch({query, ...(isNew && {at: undefined, index: 0})});
    if (!isNew) return;
    const rows = rowsNow();
    const first = rows[indexIn(rows)];
    store.patch({at: first?.id});
    if (first && first.id !== before) onMove?.(first);
  };

  const rows = rowsNow();
  const index = indexIn(rows);
  const current = rows[index];
  const run = (command: Command, press: KeyPress) => {
    const now = rowsNow();
    if (command === 'up') step(-1);
    else if (command === 'down') step(1);
    else if (command === 'pageUp') jump(indexIn(now) - (height - 2));
    else if (command === 'pageDown') jump(indexIn(now) + (height - 2));
    else if (command === 'first') jump(0);
    else if (command === 'last') jump(now.length - 1);
    else if (command === 'number') {
      const wanted = now[Number(press.name) - 1];
      if (wanted && !wanted.disabled) point(now, Number(press.name) - 1);
    } else if (command === 'pick') {
      const row = now[indexIn(now)];
      if (row) onPick?.(row);
    } else if (command === 'clear') find(emptyDraft);
    else onCancel?.();
  };

  const hasRows = () => indexIn(rowsNow()) !== -1;
  const isSearching = () => store.get().query.text !== '';
  const bindings: KeyBinding[] = [
    {keys: ['up', 'ctrl+p', ...(search ? [] : ['k'])], command: 'up', when: hasRows, description: 'choose'},
    {keys: ['down', 'ctrl+n', ...(search ? [] : ['j'])], command: 'down', when: hasRows, description: 'choose'},
    ...more,
    ...(onPick ? [{keys: ['enter'], command: 'pick', when: hasRows, description: action}] : []),
    {keys: ['pageup'], command: 'pageUp', help: rows.length > height ? 'move by page' : undefined},
    {keys: ['pagedown'], command: 'pageDown', help: rows.length > height ? 'move by page' : undefined},
    ...(search
      ? [...(closes ? [] : [{keys: ['esc'], command: 'clear', when: isSearching, description: 'clear'}]), ...editKeys]
      : [
          {keys: ['home'], command: 'first', help: 'first and last'},
          {keys: ['end'], command: 'last', help: 'first and last'},
          {keys: ['1', '2', '3', '4', '5', '6', '7', '8', '9'], command: 'number'},
        ]),
    ...(onCancel ? [{keys: closes ? ['esc', 'ctrl+c'] : ['esc'], command: 'cancel', when: () => closes || !isSearching(), description: closes ? 'close' : 'cancel'}] : []),
  ];
  useLayer({
    active,
    target,
    scope: options.scope,
    bindings,
    run(command, press) {
      if (more.some(binding => binding.command === command)) onMore?.(command, current && rowsNow()[indexIn(rowsNow())], press);
      else if (editKeys.some(binding => binding.command === command)) find(edit(store.get().query, command as EditCommand));
      else run(command as Command, press);
    },
    type: search ? ({text}) => find(insert(store.get().query, plainInput(text).replaceAll(/\s*\n\s*/g, ' '))) : undefined,
    isEmpty: () => !isSearching(),
  });

  useLayoutEffect(() => {
    // Remember the place, for when its row goes. And when the app keeps the pointer, follow it.
    const next = at ?? store.get().at ?? current?.id;
    if (next !== store.get().at || (index !== -1 && index !== store.get().index)) store.patch({at: next, index: Math.max(0, index)});
  });

  const [lastTop, setTop] = useState(0);
  const {top, from, to} = windowOf(rows.length, Math.max(0, index), height, lastTop);
  if (top !== lastTop) setTop(top);
  const {query} = state;
  return {
    rows: rows.slice(from, to).map((row, i) => ({row, focused: from + i === index})),
    above: countOf(rows.slice(0, from)),
    below: countOf(rows.slice(to)),
    total: rows.length,
    current,
    query: search && {text: query.text, x: textWidth(query.text.slice(0, query.at))},
    moveTo(id) {
      const now = rowsNow();
      point(now, now.findIndex(row => row.id === id));
    },
    startOver: () => store.set({query: emptyDraft, at: undefined, index: 0}),
  };
}
