// slashtui box 0.1.0 https://slashui.dev/docs/box
import {spansWidth, useTheme, useWidth, WidthProvider, type Border, type Span, type Tone} from '@slashtui/core';
import {Box as InkBox, type BoxProps as InkBoxProps, type DOMElement} from 'ink';
import type {ReactNode, Ref} from 'react';
import {Line, Text} from './text.js';

export interface BoxProps extends Omit<InkBoxProps, 'borderStyle' | 'padding'> {
  /** A frame. `true` takes the theme's own. */
  border?: boolean | Border;
  /** The colour of the frame. */
  tone?: Tone;
  /** It's this person's turn here, so the frame takes the accent colour. */
  focused?: boolean;
  /** Empty cells inside the frame, left and right. */
  padding?: number;
  /** The first row inside. Cut when there's no room. */
  title?: string;
  titleRight?: readonly Span[];
  ref?: Ref<DOMElement>;
  children?: ReactNode;
}

/** The cells inside a framed box. Text has to know, before it's wrapped. The same in every look: a missing line leaves its cell empty. */
export function useInside(): number {
  return useWidth().columns - 2 - 2 * useTheme().pad;
}

/** Ink's Box, with a frame from the theme and a title as its first row. */
export function Box({border = false, tone = 'subtle', focused = false, padding, title, titleRight = [], children, ...props}: BoxProps) {
  const theme = useTheme();
  const kind = border === true ? theme.border : border || 'none';
  const pad = padding ?? theme.pad;
  const {columns} = useWidth();
  if (!border) return <InkBox {...(padding !== undefined && {paddingX: padding})} {...props}>{children}</InkBox>;

  const width = typeof props.width === 'number' ? props.width : columns;
  const inside = width - 2 - 2 * pad;
  const hasLine = kind !== 'bar' && kind !== 'none';
  // Without a line there is an empty cell, so words start and stop in the same column in every look.
  const padLeft = kind === 'none' ? pad + 1 : pad;
  const padRight = hasLine ? pad : pad + 1;
  const hasTitle = Boolean(title) || titleRight.length > 0;
  // With a height of its own, what's inside has those rows and not the ones of the window.
  const rows = typeof props.height === 'number' ? props.height - (hasLine ? 2 : 0) - (hasTitle ? 1 : 0) + 1 : undefined;
  const right = titleRight.length > 0 ? spansWidth(titleRight) + 2 : 0;
  return (
    <InkBox
      flexDirection="column"
      flexShrink={0}
      width={width}
      paddingLeft={padLeft}
      paddingRight={padRight}
      {...theme.frame(focused ? 'accent' : tone, kind)}
      {...props}
    >
      {hasTitle && (
        <InkBox height={1} flexShrink={0} justifyContent={title ? 'space-between' : 'flex-end'}>
          {title && <Text bold tone={kind === 'none' && !focused && tone === 'danger' ? tone : 'default'} truncate="middle" maxWidth={inside - right}>{title}</Text>}
          {right > 0 && <Line spans={titleRight} />}
        </InkBox>
      )}
      <WidthProvider columns={inside} rows={rows}>{children}</WidthProvider>
    </InkBox>
  );
}
