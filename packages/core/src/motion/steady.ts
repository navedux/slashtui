import {useLayoutEffect, useState, useSyncExternalStore} from 'react';
import {useScreen} from '../app/screen.js';
import {useSession} from '../app/session.js';
import {Store} from '../store.js';

const stepMs = 250;

/** Lets a change through at once after a quiet moment, and then at most four times a second. */
class Steps<T> {
  readonly shown: Store<T>;
  private timer: NodeJS.Timeout | undefined;

  constructor(private latest: T) {
    this.shown = new Store(latest);
  }

  push(value: T): void {
    this.latest = value;
    if (!this.timer) this.step();
  }

  private readonly step = () => {
    this.timer = undefined;
    if (Object.is(this.latest, this.shown.get())) return;
    this.timer = setTimeout(this.step, stepMs).unref();
    this.shown.set(this.latest);
  };
}

/** For text that keeps growing. With reduced motion it grows at most four times a second. Without, this does nothing. */
export function useSteady<T>(value: T): T {
  const {still} = useSession();
  const {leaving} = useScreen();
  const [steps] = useState(() => new Steps(value));
  useLayoutEffect(() => {
    if (still) steps.push(value);
  }, [steps, still, value]);
  const shown = useSyncExternalStore(steps.shown.subscribe, steps.shown.get);
  // Someone who leaves still gets all of it.
  return still && !leaving ? shown : value;
}
