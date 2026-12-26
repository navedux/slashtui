import {useEffect, useLayoutEffect, useState} from 'react';
import {useScreen} from '../app/screen.js';
import {useFocusable, useHintsIn, useKeys, useScope} from '../keys/hooks.js';
import {Scope, type Hint} from '../keys/router.js';
import {useStore} from '../store.js';
import {useList} from './list.js';
import {bestMatches} from './match.js';
import type {Command} from './prompt.js';

export interface PaletteOptions {
  commands: readonly Command[];
  /** The app opens and closes it. Without this it opens with `openKey`. */
  open?: boolean;
  onOpenChange?(isOpen: boolean): void;
  openKey?: string;
  /** The ones used last, the newest first. Without this it remembers them while the app runs. */
  recentIds?: readonly string[];
  /** After it has closed, and after the command's own `run`. */
  onRun?(command: Command): void;
  /** Rows to show at once, with "3 more" counted in. A low window shows fewer. */
  maxVisible?: number;
}

export interface PaletteRow {
  id: string;
  /** Undefined for the name of a group. */
  command?: Command;
  heading?: string;
  focused: boolean;
}

export interface Palette {
  open: boolean;
  rows: PaletteRow[];
  above: number;
  below: number;
  /** How many there are, or how many match. */
  total: number;
  /** Rows the list takes when nothing is searched for. */
  height: number;
  query: {text: string; x: number};
  /** Empty when a status row says them already. */
  hints: readonly Hint[];
}

interface Row {
  id: string;
  command?: Command;
  heading?: string;
  disabled?: boolean;
}

const asRow = (command: Command): Row => ({id: command.id, command, disabled: command.disabled});

/** The last ones, and then every group under its name. */
function inGroups(commands: readonly Command[], recentIds: readonly string[]): Row[] {
  const recent = recentIds.flatMap(id => commands.find(command => command.id === id && !command.disabled) ?? []).slice(0, 3);
  const groups = new Map<string, Command[]>(recent.length > 0 ? [['Recent', recent]] : []);
  for (const command of commands) {
    if (recent.includes(command)) continue;
    const {group = 'Commands'} = command;
    groups.set(group, [...(groups.get(group) ?? []), command]);
  }
  return [...groups].flatMap(([heading, inside]) => [...(groups.size > 1 ? [{id: `group ${heading}`, heading, disabled: true}] : []), ...inside.map(asRow)]);
}

/** Every command of an app, found by typing. It has the keys until it's closed. */
export function usePalette({commands, open: kept, onOpenChange, openKey = 'ctrl+k', recentIds, onRun, maxVisible = 10}: PaletteOptions): Palette {
  const around = useScope();
  const {router} = around;
  const {rows: windowRows} = useScreen();
  const [scope] = useState(() => Object.assign(new Scope(router.nextOrder(), router, around), {modal: true, active: false}));
  useLayoutEffect(() => router.add('scopes', scope), [router, scope]);
  const {target} = useFocusable({scope});
  const [{open, last}, store] = useStore((): {open: boolean; last: readonly string[]} => ({open: false, last: []}));

  const all = inGroups(commands, recentIds ?? last);
  // Around it: its frame, the search and the row under it, the hints, the status row, and the one row a terminal needs.
  const height = Math.max(3, Math.min(maxVisible, windowRows - 8));
  const list = useList<Row>({
    rows: all,
    // A command that's off can still be found, so someone learns that it exists.
    search: (_, query) => bestMatches(commands, query, ({id, label, group, keywords = []}) => ({names: [label, id], others: [...keywords, ...(group ? [group] : [])]})).map(asRow),
    height,
    target,
    scope,
    action: 'run',
    onPick({command}) {
      ask(false);
      store.patch({last: [command!.id, ...store.get().last.filter(id => id !== command!.id)]});
      command!.run?.();
      onRun?.(command!);
    },
    closes: true,
    onCancel: () => ask(false),
  });

  const show = (next: boolean) => {
    if (next === store.get().open) return;
    if (next) list.startOver();
    store.patch({open: next});
    // Not after the next draw: a second key can come before that.
    router.update(scope, {active: next});
  };
  const ask = (next: boolean) => {
    if (kept === undefined) show(next);
    onOpenChange?.(next);
  };
  useEffect(() => {
    if (kept !== undefined) show(kept);
  });
  useKeys([{keys: [openKey], command: 'open', description: 'commands'}], () => ask(true), {active: kept === undefined});

  return {
    open,
    rows: list.rows.map(({row: {id, command, heading}, focused}) => ({id, command, heading, focused})),
    above: list.above,
    below: list.below,
    total: list.total,
    height: Math.min(height, all.length),
    query: list.query!,
    hints: useHintsIn(scope),
  };
}
