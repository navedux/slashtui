// slashtui card-frame 0.1.0 https://slashui.dev/docs/card-frame
import {spansWidth, useOwnHints, useTheme, useWidth, type Decision, type Span, type Tone} from '@slashtui/core';
import type {ReactNode} from 'react';
import {Box} from './box.js';
import {KeyHints} from './key-hints.js';
import {Line, Text} from './text.js';

export interface CardFrameProps {
  decision: Pick<Decision<string>, 'visible' | 'active' | 'waiting'>;
  title: string;
  titleRight?: readonly Span[];
  /** The colour of the frame. */
  tone?: Tone;
  children: ReactNode;
}

/** Around everything that asks for a yes. While someone is typing it waits in one row, and leaves the keys alone. */
export function CardFrame({decision: {visible, active, waiting}, title, titleRight = [], tone = 'accent', children}: CardFrameProps) {
  const {icons, border} = useTheme();
  const {columns} = useWidth();
  const hints = useOwnHints();
  if (!visible) return null;
  if (!active) {
    const right: Span[] = [{text: 'tab'}, {text: ' to answer', tone: 'muted'}];
    return (
      <Box width={columns} paddingRight={2} justifyContent="space-between" marginBottom={1} flexShrink={0}>
        <Text wrap="truncate">
          <Text tone="accent">{`${icons.waiting} `}</Text>
          <Text truncate="middle" maxWidth={columns - 6 - spansWidth(right)}>{title}</Text>
        </Text>
        <Line spans={right} />
      </Box>
    );
  }
  const count: Span[] = waiting > 1 ? [{text: `1 of ${waiting}${titleRight.length > 0 ? '  ' : ''}`, tone: 'muted'}] : [];
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Box border tone={tone} title={title} titleRight={[...count, ...titleRight]} marginBottom={border === 'bar' ? 1 : 0}>{children}</Box>
      {hints.length > 0 && <KeyHints hints={hints} />}
    </Box>
  );
}
