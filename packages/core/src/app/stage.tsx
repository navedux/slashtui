import {useEffect, useRef, useState, type ReactNode} from 'react';
import {RouterProvider, useFocusable, useLatest, useLayer} from '../keys/hooks.js';
import {named, typed, type KeyPress} from '../keys/press.js';
import {Router} from '../keys/router.js';
import {splitCharacters} from '../text/width.js';
import {SessionContext, useSession, type Session} from './session.js';
import {Toasts} from './toasts.js';

/** A number waits that many milliseconds, `:down` presses a key, and anything else is typed letter by letter. */
export type Step = number | string;

const letterMs = 55;
const keyMs = 120;
/** The end stays this long before it starts over. */
const endMs = 2500;

export interface StageProps {
  /** What it does by itself, again and again. Not for someone who asked for less motion. */
  play?: readonly Step[];
  /** The person has the keys in it. It starts anew when this changes. */
  live?: boolean;
  /** While it's live: something inside called useExit(). What it drew stays, and it gets no more keys. */
  onExit?(code?: number): void;
  /** While it's live: an Esc that nothing inside has a use for. */
  onEscape?(): void;
  children: ReactNode;
}

/** An app inside an app, with its own keys, focus and messages. For a demo, or a preview of what someone builds. */
export function Stage({play = [], live = false, children, ...leaving}: StageProps) {
  const [round, setRound] = useState(0);
  return (
    <Round key={`${live} ${round}`} play={play} live={live} {...leaving} onEnd={() => setRound(round + 1)}>
      {children}
    </Round>
  );
}

const asPresses = (step: Step): (number | KeyPress)[] => {
  if (typeof step === 'number') return [step];
  if (/^:./.test(step)) return [named(step.slice(1)), keyMs];
  return splitCharacters(step).flatMap(character => [typed(character), letterMs]);
};

function Round({play, live, onExit, onEscape, onEnd, children}: StageProps & {play: readonly Step[]; live: boolean; onEnd(): void}) {
  const around = useSession();
  const latest = useLatest({onExit, onEnd});
  const hasLeft = useRef(false);
  const [router] = useState(() => new Router(around.drawNow));
  const [session] = useState((): Session => {
    const toasts = new Toasts();
    return {
      ...around,
      // Or what's finished in here would be printed into the history of the app around it.
      fullScreen: true,
      toasts,
      toast: toast => (around.logs || around.reader ? around.toast(toast) : toasts.add(toast)),
      leave(code) {
        hasLeft.current = true;
        latest.current.onExit?.(code);
      },
      ...(!live && {leave() {}, claimFull: () => () => {}, showFull() {}}),
    };
  });

  const [steps] = useState(() => (live || around.still ? [] : play.flatMap(asPresses)));
  useEffect(() => {
    if (steps.length === 0) return;
    let timer: NodeJS.Timeout | undefined;
    const go = (at: number) => {
      const step = steps[at];
      if (typeof step === 'object') {
        router.press(step);
        go(at + 1);
      } else timer = setTimeout(() => (step === undefined ? latest.current.onEnd() : go(at + 1)), step ?? endMs).unref();
    };
    go(0);
    return () => clearTimeout(timer);
  }, [latest, router, steps]);

  const {target} = useFocusable({disabled: !live, autoFocus: live});
  useLayer({
    active: live,
    target,
    bindings: [],
    run() {},
    take(press) {
      if (!hasLeft.current && router.press(press)) return true;
      if (press.name !== 'esc' || !onEscape) return false;
      onEscape();
      return true;
    },
  });
  return (
    <SessionContext value={session}>
      <RouterProvider router={router}>{children}</RouterProvider>
    </SessionContext>
  );
}
