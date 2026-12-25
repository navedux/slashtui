import {createContext, useContext, type ReactNode} from 'react';
import type {Appearance} from '../terminal/appearance.js';
import type {TerminalCapabilities} from '../terminal/capabilities.js';

/** What every part of core can reach while the app runs. */
export interface Session {
  /** Log mode: nothing is drawn, parts write lines. */
  logs: boolean;
  appearance: Appearance;
  capabilities: TerminalCapabilities;
  env: Record<string, string | undefined>;
  /** Nothing moves: the person asked for that, or this is a log. */
  still: boolean;
  write(line: string, to: 'stdout' | 'stderr'): void;
  leave(code?: number): void;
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
