import {useState, useSyncExternalStore} from 'react';

/**
 * State that changes the moment a key arrives. Two quick keys can come before React draws again,
 * and the second one has to see what the first one did.
 */
export class Store<State> {
  private readonly listeners = new Set<() => void>();

  constructor(private state: State) {}

  readonly get = (): State => this.state;

  set(next: State): void {
    if (Object.is(next, this.state)) return;
    this.state = next;
    for (const listener of this.listeners) listener();
  }

  patch(change: Partial<State>): void {
    this.set({...this.state, ...change});
  }

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export function useStore<State>(initial: () => State): [State, Store<State>] {
  const [store] = useState(() => new Store(initial()));
  return [useSyncExternalStore(store.subscribe, store.get), store];
}
