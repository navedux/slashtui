import {createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode} from 'react';
import type {KeyPress} from './press.js';
import {Router, Scope, type Hint, type KeyBinding, type Layer, type Target} from './router.js';

export type {Hint, KeyBinding, KeyPress};

const ScopeContext = createContext<Scope | undefined>(undefined);

export function useScope(): Scope {
  const scope = useContext(ScopeContext);
  if (!scope) throw new Error('Start your app with renderApp() from @slashtui/core.');
  return scope;
}

export function RouterProvider({router, children}: {router: Router; children: ReactNode}) {
  return <ScopeContext value={router.root}>{children}</ScopeContext>;
}

export interface FocusScopeProps {
  /** Keeps the keys. Nothing under it gets any. */
  modal?: boolean;
  active?: boolean;
  /** One of the parts next to each other: its keys work only while it has the focus. Tab goes from one to the next. */
  pane?: boolean;
  /** Take the focus when it appears, or when this becomes true. A modal scope always has the keys. */
  autoFocus?: boolean;
  onEscape?(): void;
  children: ReactNode;
}

/** A part of the app with its own keys, like a palette or a pane. */
export function FocusScope({modal = false, active = true, pane = false, autoFocus = false, onEscape, children}: FocusScopeProps) {
  const parent = useScope();
  const {router} = parent;
  const [scope] = useState(() => Object.assign(new Scope(router.nextOrder(), router, parent), {pane}));
  const [itself] = useState((): Target => ({order: router.nextOrder(), scope, disabled: false, isPane: true}));
  useLayoutEffect(() => {
    router.update(scope, {modal, active, pane, onEscape});
  });
  useLayoutEffect(() => router.add('scopes', scope), [router, scope]);
  useLayoutEffect(() => (pane ? router.add('targets', itself) : undefined), [itself, pane, router]);
  useEffect(() => {
    if (autoFocus) router.focusFirst(scope);
  }, [autoFocus, router, scope]);
  return <ScopeContext value={scope}>{children}</ScopeContext>;
}

export interface Focus {
  focused: boolean;
  focus(): void;
  target: Target;
}

/** One place that can have the focus. Without anything else on screen, it has it. */
export function useFocusable({autoFocus = false, disabled = false, scope: own}: {autoFocus?: boolean; disabled?: boolean; scope?: Scope} = {}): Focus {
  const around = useScope();
  const scope = own ?? around;
  const {router} = scope;
  const [target] = useState((): Target => ({order: router.nextOrder(), scope, disabled}));
  const focused = useSyncExternalStore(router.subscribe, () => router.focused() === target);
  useLayoutEffect(() => router.disable(target, disabled), [disabled, router, target]);
  useLayoutEffect(() => router.add('targets', target), [router, target]);
  useLayoutEffect(() => {
    if (autoFocus) router.focus(target);
  }, [autoFocus, router, target]);
  return {focused, focus: () => router.focus(target), target};
}

export interface KeysOptions {
  active?: boolean;
  /** Only while this has the focus. Without it, the keys work anywhere in the scope. */
  focus?: Focus;
}

/** Keys for one component. The hints on screen come from the same list. */
export function useKeys<Command extends string>(
  bindings: readonly KeyBinding<Command>[],
  run: (command: Command, press: KeyPress) => void,
  {active = true, focus}: KeysOptions = {},
): void {
  useLayer({bindings, run: run as Layer['run'], active, target: focus?.target});
}

type LayerInput = Pick<Layer, 'bindings' | 'run' | 'type' | 'take' | 'isEmpty' | 'extraHints'> & {active?: boolean; target?: Target; scope?: Scope};

export function useLayer({active = true, type, take, isEmpty, extraHints, target, scope: own, ...rest}: LayerInput): void {
  const around = useScope();
  const scope = own ?? around;
  const {router} = scope;
  const [layer] = useState((): Layer => ({order: router.nextOrder(), scope, active, ...rest}));
  // Changed after every draw. Its place in the order stays.
  useLayoutEffect(() => {
    Object.assign(layer, {active, type, take, isEmpty, extraHints, target, ...rest});
    router.changed();
  });
  useLayoutEffect(() => router.add('layers', layer), [router, layer]);
}

const nothing: readonly Hint[] = [];

/** The keys that work right now, for a status row or a help screen. */
export function useHints(): readonly Hint[] {
  const {router} = useScope();
  useLayoutEffect(() => router.showsHints(), [router]);
  return useSyncExternalStore(router.subscribe, router.hints);
}

/** For a part that shows its own hints: only while the keys are there, and no status row shows them already. */
export function useOwnHints(): readonly Hint[] {
  return useHintsIn(useScope());
}

export function useHintsIn({router, region}: Scope): readonly Hint[] {
  return useSyncExternalStore(router.subscribe, () => (router.hasStatusRow || router.region() !== region ? nothing : router.hints()));
}

/** Run something after every draw without keeping an old copy of it. */
export function useLatest<Value>(value: Value): {readonly current: Value} {
  const latest = useRef(value);
  useLayoutEffect(() => {
    latest.current = value;
  });
  return latest;
}
