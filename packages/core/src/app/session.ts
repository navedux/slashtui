import {createContext, useContext, type ReactNode} from 'react';
import type {Appearance} from '../terminal/appearance.js';
import type {TerminalCapabilities} from '../terminal/capabilities.js';
import type {ToastInput, Toasts} from './toasts.js';

/** What takes the place of drawing in a log, and for someone with a screen reader. */
export interface LogLine {
  /** Only the answer goes to stdout. A `reader` line isn't for logs: it's news only to someone who listens, like their own message. */
  to: 'stdout' | 'stderr' | 'reader';
  text: string;
  /** For someone who listens, when that has to be different. */
  spoken?: string;
}

/** What every part of core can reach while the app runs. */
export interface Session {
  /** Log mode: nothing is drawn, parts write lines. */
  logs: boolean;
  /** Someone listens with a screen reader: only what has the keys is drawn, the rest is lines above it. */
  reader: boolean;
  /** The app has the whole window. Then nothing goes into the terminal's own history. */
  fullScreen: boolean;
  appearance: Appearance;
  capabilities: TerminalCapabilities;
  env: Record<string, string | undefined>;
  /** Nothing moves: the person asked for that, or this is a log. */
  still: boolean;
  write(line: LogLine): void;
  toasts: Toasts;
  toast(toast: ToastInput): () => void;
  leave(code?: number): void;
  /** Draws what has changed now, and not in the next picture. */
  drawNow(): void;
  /** Says what Ctrl+O shows. Returns the way to take it back. */
  claimFull(full: () => ReactNode): () => void;
  showFull(): void;
  /** Gives the terminal to another program until `run` is done. New rows wait. */
  lend(run: () => Promise<void>): Promise<void>;
}

export const SessionContext = createContext<Session | undefined>(undefined);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Start your app with renderApp() from @slashtui/core.');
  return session;
}
