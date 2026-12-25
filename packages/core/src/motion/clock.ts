import {useSyncExternalStore} from 'react';
import {useSession} from '../app/session.js';

const stepMs = 80;

// One timer for everything that moves, so it all moves together.
const listeners = new Set<() => void>();
let step = 0;
let now = Date.now();
let timer: NodeJS.Timeout | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  now = Date.now();
  timer ??= setInterval(() => {
    step++;
    now = Date.now();
    for (const next of listeners) next();
  }, stepMs).unref(); // an app that has nothing left to do can end
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearInterval(timer);
    timer = undefined;
  };
}
const never = () => () => {};

/** Counts steps of 80 ms. Stands still at 0 when it isn't active, and with reduced motion. */
export function useFrame(active = true): number {
  const {still} = useSession();
  const moves = active && !still;
  return useSyncExternalStore(moves ? subscribe : never, () => (moves ? step : 0));
}

/** Milliseconds since `startedAt`. With reduced motion it counts whole seconds. */
export function useElapsed(startedAt: number | undefined): number {
  const {still, logs} = useSession();
  const counts = startedAt !== undefined && !logs;
  return useSyncExternalStore(counts ? subscribe : never, () => {
    if (!counts) return 0;
    const elapsed = Math.max(0, now - startedAt);
    return still ? Math.floor(elapsed / 1000) * 1000 : elapsed;
  });
}
