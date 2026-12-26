// slashtui app-shell 0.1.0 https://slashui.dev/docs/app-shell
import {useBoxRows, useCapabilities, useLog, useWidth} from '@slashtui/core';
import type {ReactNode} from 'react';
import {Box} from './box.js';

export interface AppShellProps {
  /** At the top, like a name or tabs. */
  header?: ReactNode;
  /** At the bottom, like a TokenStatusBar. */
  status?: ReactNode;
  /** What's between them. A function gets the rows there are, for something that fills them. */
  children: ReactNode | ((rows: number) => ReactNode);
}

/** An app that takes the whole window. Start it with renderApp(<App />, {fullScreen: true}). */
export function AppShell({header, status, children}: AppShellProps) {
  const {rows} = useCapabilities();
  const {full} = useWidth();
  const {box, rows: bodyRows} = useBoxRows();
  const isLines = useLog(null);
  const inside = (count: number) => (typeof children === 'function' ? count > 0 && children(count) : children);
  if (isLines) return <>{header}{inside(rows)}{status}</>;
  const gap = rows >= 16 ? 1 : 0;
  return (
    <Box flexDirection="column" width={full} height={rows - 1}>
      {header && <Box flexDirection="column" flexShrink={0} marginBottom={gap}>{header}</Box>}
      <Box ref={box} flexDirection="column" flexGrow={1} flexShrink={1} flexBasis={0} overflow="hidden">{inside(bodyRows)}</Box>
      {status && <Box flexDirection="column" flexShrink={0} marginTop={gap}>{status}</Box>}
    </Box>
  );
}
