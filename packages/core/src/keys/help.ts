import {useLayoutEffect, useState} from 'react';
import {useViewport} from '../input/viewport.js';
import {useStore} from '../store.js';
import {useHintsIn, useKeys, useLayer, useScope} from './hooks.js';
import {Scope, type Hint} from './router.js';

export interface HelpOptions {
  /** How many keys to put next to each other. */
  across?: number;
  /** How many rows there's room for. The rest scrolls. */
  height?: number;
}

export interface Help {
  open: boolean;
  /** All of them. */
  keys: readonly Hint[];
  /** The rows in view. They read down first, then across. */
  rows: readonly (readonly Hint[])[];
  above: number;
  below: number;
  /** How to scroll and close it. Empty when a status row says so already. */
  hints: readonly Hint[];
}

/** `?` opens a list of every key that works right now. The list has the keys until it's closed. */
export function useHelp({across = 1, height = Infinity}: HelpOptions = {}): Help {
  const scope = useScope();
  const {router} = scope;
  const [list] = useState(() => Object.assign(new Scope(router.nextOrder(), router, scope), {modal: true, active: false}));
  useLayoutEffect(() => router.add('scopes', list), [router, list]);
  const [{open, keys}, store] = useStore((): {open: boolean; keys: readonly Hint[]} => ({open: false, keys: []}));
  const perColumn = Math.ceil(keys.length / across);
  const view = useViewport({length: perColumn, height});
  const show = (next: boolean) => {
    store.set({open: next, keys: next ? router.keysIn(scope.region).filter(({keys: [key]}) => key !== '?') : []});
    // Not after the next draw: a second key can come before that.
    router.update(list, {modal: true, active: next, onEscape: undefined});
  };

  useKeys([{keys: ['?'], command: 'open', description: 'help'}], () => {
    view.toStart();
    show(true);
  });
  const scrolls = view.above + view.below > 0 ? 'scroll' : undefined;
  useLayer({
    scope: list,
    bindings: [
      {keys: ['up', 'k'], command: 'up', description: scrolls},
      {keys: ['down', 'j'], command: 'down', description: scrolls},
      {keys: ['pageup'], command: 'pageUp'},
      {keys: ['pagedown', 'space'], command: 'pageDown'},
      {keys: ['esc', '?', 'q', 'ctrl+c'], command: 'close', description: 'close'},
    ],
    run(command) {
      if (command === 'close') show(false);
      else if (command === 'up' || command === 'down') view.scroll(command === 'up' ? -1 : 1);
      else view.page(command === 'pageUp' ? -1 : 1);
    },
  });

  const rows = Array.from({length: perColumn}, (_, row) => keys.filter((_key, i) => i % perColumn === row));
  return {open, keys, rows: rows.slice(view.from, view.to), above: view.above, below: view.below, hints: useHintsIn(list)};
}
