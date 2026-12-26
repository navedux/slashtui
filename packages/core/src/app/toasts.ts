import {useEffect, useSyncExternalStore} from 'react';
import {useKeys} from '../keys/hooks.js';
import {Store} from '../store.js';
import {useScreen} from './screen.js';
import {useSession, type LogLine} from './session.js';

export interface ToastInput {
  message: string;
  /** One more sentence, quieter. */
  description?: string;
  tone?: 'info' | 'success' | 'warning' | 'danger';
  /** How long it stays. 4 seconds, or 6 with an action. */
  durationMs?: number;
  /** What someone can still do about it, like undo. Its key works while they type, so it has ctrl or alt in it. */
  action?: {label: string; key: `ctrl+${string}` | `alt+${string}`; run(): void};
}

export interface ToastItem extends ToastInput {
  id: number;
}

const most = 3;
const tags = {info: '[info]', success: '[ok]', warning: '[warn]', danger: '[error]'};

/** The short messages of one app. */
export class Toasts {
  readonly store = new Store<readonly ToastItem[]>([]);
  private readonly left = new Map<number, number>();
  private lastId = 0;

  add(toast: ToastInput): () => void {
    const id = ++this.lastId;
    // The same words again are the same message, and it starts over.
    const others = this.store.get().filter(({message}) => message !== toast.message);
    this.left.set(id, toast.durationMs ?? (toast.action ? 6000 : 4000));
    this.store.set([...others, {...toast, id}].slice(-most));
    return () => this.remove(id);
  }

  remove(id: number): void {
    this.left.delete(id);
    if (this.store.get().some(toast => toast.id === id)) this.store.set(this.store.get().filter(toast => toast.id !== id));
  }

  /** Lets their time pass. Returns the way to stop it, and what was left stays. */
  run(): () => void {
    const since = Date.now();
    const timers = this.store.get().map(({id}) => ({id, timer: setTimeout(() => this.remove(id), this.left.get(id)).unref()}));
    return () => {
      for (const {id, timer} of timers) {
        clearTimeout(timer);
        const left = this.left.get(id);
        if (left !== undefined) this.left.set(id, Math.max(0, left - (Date.now() - since)));
      }
    };
  }
}

/** Shows a short message that goes away by itself. In a log it's one line, at once. Returns the way to take it back. */
export function useToast(): (toast: ToastInput) => () => void {
  return useSession().toast;
}

/** The line for a log. Someone who listens also hears what they can press. */
export function toastLine({message, description, tone = 'info', action}: ToastInput): LogLine {
  const text = `${tags[tone]} ${[message, description].filter(Boolean).join(': ')}`;
  return {to: 'stderr', text, ...(action && {spoken: `${text}. ${action.key} to ${action.label}`})};
}

/** The messages to draw, the newest last. Their time passes only while someone can see them. */
export function useToasts(): readonly ToastItem[] {
  const {toasts} = useSession();
  const {paused} = useScreen();
  const shown = useSyncExternalStore(toasts.store.subscribe, toasts.store.get);
  useEffect(() => (paused ? undefined : toasts.run()), [paused, shown, toasts]);
  // The newest one first, when two of them have the same key.
  const withKeys = shown.filter(({action}) => action).toReversed();
  useKeys(
    withKeys.map(({id, action}) => ({keys: [action!.key], command: String(id), help: action!.label})),
    command => {
      const toast = withKeys.find(({id}) => String(id) === command)!;
      toasts.remove(toast.id);
      toast.action!.run();
    },
  );
  return shown;
}
