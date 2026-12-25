// slashtui stack 0.1.0 https://slashui.dev/docs/stack
import {useTheme, useWidth} from '@slashtui/core';
import type {ReactNode} from 'react';
import {Box} from './box.js';

export interface StackProps {
  direction?: 'column' | 'row';
  /** Cells between things in a row, rows between things in a column. */
  gap?: number;
  align?: 'start' | 'center' | 'end';
  /** A row goes on below when it's full, and stays a row everywhere. */
  wrap?: boolean;
  children?: ReactNode;
}

const sides = {start: 'flex-start', center: 'center', end: 'flex-end'} as const;

/** Things under each other, or next to each other. In a narrow place a row becomes a column. */
export function Stack({direction = 'column', gap, align = 'start', wrap = false, children}: StackProps) {
  const theme = useTheme();
  const {name} = useWidth();
  if (direction === 'row' && (wrap || name !== 'compact')) {
    return <Box columnGap={gap ?? 2} alignItems={sides[align]} flexWrap={wrap ? 'wrap' : 'nowrap'}>{children}</Box>;
  }
  return <Box flexDirection="column" rowGap={direction === 'column' ? gap ?? theme.gap : theme.gap} alignItems={sides[align]}>{children}</Box>;
}
