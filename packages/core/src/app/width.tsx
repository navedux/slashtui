import {createContext, useContext, type ReactNode} from 'react';
import {useTheme} from '../theme/provider.js';
import {useScreen} from './screen.js';

export type WidthName = 'compact' | 'standard' | 'wide';

export interface Width {
  /** For text and frames. Stops at the theme's limit. */
  columns: number;
  /** Everything there is, for tables, logs and panes. */
  full: number;
  name: WidthName;
}

const WidthContext = createContext<number | undefined>(undefined);

/** The width this part really has. */
export function useWidth(): Width {
  const {width} = useScreen();
  const {maxWidth} = useTheme();
  const full = useContext(WidthContext) ?? width;
  return {columns: Math.min(full, maxWidth), full, name: full < 60 ? 'compact' : full <= 100 ? 'standard' : 'wide'};
}

/** A frame or a pane tells what's inside how much room is left. */
export function WidthProvider({columns, children}: {columns: number; children: ReactNode}) {
  return <WidthContext value={Math.max(1, columns)}>{children}</WidthContext>;
}
