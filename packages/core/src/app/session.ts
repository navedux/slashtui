import {createContext, useContext, type ReactNode} from 'react';
import type {Appearance} from '../terminal/appearance.js';

/** What every part of core can reach while the app runs. */
export interface Session {
  /** Log mode: nothing is drawn, parts write lines. */
  logs: boolean;
  appearance: Appearance;
  write(line: string, to: 'stdout' | 'stderr'): void;
  leave(code?: number): void;
  /** Says what Ctrl+O shows. Returns the way to take it back. */
  claimFull(full: () => ReactNode): () => void;
}

export const SessionContext = createContext<Session | undefined>(undefined);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('Start your app with renderApp() from @slashtui/core.');
  return session;
}
