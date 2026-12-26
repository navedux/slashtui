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
  /** Sits in the frame's top line. Cut when there's no room. */
  title?: string;
  titleRight?: readonly Span[];
  ref?: Ref<DOMElement>;
  children?: ReactNode;
}

/** Cells the frame takes, left and right. The bar leaves its right side empty, so words stop in the same column in every look. */
const sides: Record<Border, number> = {rounded: 2, single: 2, double: 2, bold: 2, bar: 2, none: 0};

/** The cells inside a framed box. Text has to know, before it's wrapped. */
export function useInside(border?: Border, padding?: number): number {
  const theme = useTheme();
  return useWidth().columns - sides[border ?? theme.border] - 2 * (padding ?? theme.pad);
}

/** Ink's Box, with a frame from the theme and a title in the frame. */
export function Box({border = false, tone = 'subtle', focused = false, padding, title, titleRight = [], children, ...props}: BoxProps) {
  const theme = useTheme();
  const kind = border === true ? theme.border : border || 'none';
  const pad = padding ?? theme.pad;
  const {columns} = useWidth();
  if (!border) return <InkBox {...(padding !== undefined && {paddingX: padding})} {...props}>{children}</InkBox>;

  const width = typeof props.width === 'number' ? props.width : columns;
  const inside = width - sides[kind] - 2 * pad;
  const hasLine = kind !== 'bar' && kind !== 'none';
  const padRight = kind === 'bar' ? pad + 1 : pad;
  const hasTitle = Boolean(title) || titleRight.length > 0;
  // With a height of its own, what's inside has those rows and not the ones of the window.
  const rows = typeof props.height === 'number' ? props.height - (hasLine ? 2 : hasTitle ? 1 : 0) + 1 : undefined;
  const right = titleRight.length > 0 ? spansWidth(titleRight) + 2 : 0;
  return (
    <InkBox
      flexDirection="column"
      flexShrink={0}
      width={width}
      paddingLeft={pad}
      paddingRight={padRight}
      paddingTop={hasTitle && !hasLine ? 1 : 0}
      {...theme.frame(focused ? 'accent' : tone, kind)}
      {...props}
    >
      {hasTitle && (
        <InkBox position="absolute" top={hasLine ? -1 : 0} left={hasLine ? 0 : pad} right={hasLine ? 0 : padRight} justifyContent={title ? 'space-between' : 'flex-end'}>
          {title && <Text truncate="middle" maxWidth={inside - right}>{hasLine ? ` ${title} ` : title}</Text>}
          {right > 0 && <Line spans={hasLine ? [{text: ' '}, ...titleRight, {text: ' '}] : titleRight} />}
        </InkBox>
      )}
      <WidthProvider columns={inside} rows={rows}>{children}</WidthProvider>
    </InkBox>
  );
}
