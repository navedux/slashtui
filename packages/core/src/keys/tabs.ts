import {useEffect} from 'react';
import {useKept} from '../input/question.js';
import {useStore} from '../store.js';
import {useKeys} from './hooks.js';

export interface Tab {
  id: string;
  label: string;
  /** Beside the label, like how many there are. */
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsOptions {
  tabs: readonly Tab[];
  /** The app keeps it. */
  activeId?: string;
  onChange?(id: string): void;
}

const numbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** Which tab shows. Left and right work beside a list, and stay with a tree or a text field that has the focus. */
export function useTabs({tabs, activeId, onChange}: TabsOptions): {activeId: string | undefined; index: number} {
  const firstOn = tabs.find(({disabled}) => !disabled)?.id;
  const [kept, store] = useStore(() => activeId ?? firstOn);
  useKept(activeId, store.get, id => store.set(id));
  /** One that isn't there can't be open. Then it's the first. */
  const openOf = (id: string | undefined) => (tabs.some(tab => tab.id === id) ? id : firstOn);
  const show = (tab: Tab | undefined) => {
    if (!tab || tab.disabled || tab.id === openOf(store.get())) return;
    store.set(tab.id);
    onChange?.(tab.id);
  };
  const step = (by: 1 | -1) => {
    const on = tabs.filter(({disabled}) => !disabled);
    const at = on.findIndex(({id}) => id === openOf(store.get()));
    show(on[(at + by + on.length) % on.length]);
  };
  const canMove = () => tabs.filter(({disabled}) => !disabled).length > 1;
  useKeys(
    [
      {keys: ['left', 'h'], command: 'left', when: canMove, description: 'switch tab'},
      {keys: ['right', 'l'], command: 'right', when: canMove, description: 'switch tab'},
      {keys: numbers, command: 'number'},
    ],
    (command, {name}) => {
      if (command === 'number') show(tabs[Number(name) - 1]);
      else step(command === 'left' ? -1 : 1);
    },
  );
  const id = openOf(activeId ?? kept);
  useEffect(() => {
    // They came late, or the open one has gone. The app shows what belongs to a tab, so it has to know.
    if (activeId !== undefined || id === undefined || id === store.get()) return;
    store.set(id);
    onChange?.(id);
  });
  return {activeId: id, index: tabs.findIndex(tab => tab.id === id)};
}
