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
const RowsContext = createContext<number | undefined>(undefined);

/** The width this part really has. */
export function useWidth(): Width {
  const {width} = useScreen();
  const {maxWidth} = useTheme();
  const full = useContext(WidthContext) ?? width;
  return {columns: Math.min(full, maxWidth), full, name: full < 60 ? 'compact' : full <= 100 ? 'standard' : 'wide'};
}

/** The rows this part can count on: those of the window, or of the box it's in. */
export function useWindowRows(): number {
  const {rows} = useScreen();
  return useContext(RowsContext) ?? rows;
}

/**
 * A frame or a pane tells what's inside how much room is left.
 * `rows` is for a box with a height of its own. Like in a window, one of them stays free, so give one more than there are.
 */
export function WidthProvider({columns, rows, children}: {columns: number; rows?: number; children: ReactNode}) {
  const around = useContext(RowsContext);
  return (
    <WidthContext value={Math.max(1, columns)}>
      <RowsContext value={rows ?? around}>{children}</RowsContext>
    </WidthContext>
  );
}
