import {useLayoutEffect} from 'react';
import {useStore} from '../store.js';

export interface ViewportOptions {
  /** How many lines there are. */
  length: number;
  /** How many fit. */
  height: number;
  /** Stay at the end while new lines arrive. */
  follow?: boolean;
  /** Something else is shown now, so start at the top. */
  id?: string;
}

/** A fixed window onto something longer. */
export interface Viewport {
  /** The first line in view, and the one after the last. */
  from: number;
  to: number;
  above: number;
  below: number;
  following: boolean;
  /** The last line has been on screen. */
  sawEnd: boolean;
  /** False when there was nothing left in that direction. */
  scroll(by: number): boolean;
  page(by: 1 | -1): boolean;
  toStart(): void;
  toEnd(): void;
  follow(on: boolean): void;
}

export function useViewport({length, height, follow = false, id = ''}: ViewportOptions): Viewport {
  const initial = {id, top: 0, following: follow, sawEnd: false};
  const [stored, store] = useStore(() => initial);
  const last = Math.max(0, length - height);
  const current = stored.id === id ? stored : initial;
  const from = current.following ? last : Math.min(current.top, last);
  const to = Math.min(length, from + height);

  useLayoutEffect(() => {
    if (store.get() !== current) store.set(current);
    if (to >= length && !store.get().sawEnd) store.patch({sawEnd: true});
  });

  const moveTo = (top: number) => {
    const {top: before, following} = store.get();
    const now = following ? last : Math.min(before, last);
    const next = Math.max(0, Math.min(last, top));
    // Back at the end, new lines pull it along again.
    store.patch({top: next, following: follow && next === last});
    return next !== now;
  };
  const top = () => (store.get().following ? last : Math.min(store.get().top, last));
  return {
    from,
    to,
    above: from,
    below: length - to,
    following: current.following,
    sawEnd: current.sawEnd || to >= length,
    scroll: by => moveTo(top() + by),
    page: by => moveTo(top() + by * Math.max(1, height - 1)),
    toStart: () => void moveTo(0),
    toEnd: () => void moveTo(last),
    follow: on => store.patch({following: on, top: last}),
  };
}
