// slashui card-frame 0.1.0 https://slashui.dev/docs/card-frame
import {spansWidth, useCapabilities, useOwnHints, useTheme, useWidth, type Decision, type Span, type Tone} from '@slashtui/core';
import type {ReactNode} from 'react';
import {Box} from './box.js';
import {KeyHints} from './key-hints.js';
import {Line, Text} from './text.js';

/** How many rows a card can give to what it's about. In a low window it also has to go without a frame. */
export function useCardRoom(choices: number): {rows: number; framed: boolean} {
  const {rows} = useCapabilities();
  const {border, gap} = useTheme();
  // Around it: the frame or an empty row, the title, "3 more lines", an empty row, the choices, the status row, and one row the terminal needs.
  // Choices in one row are keys, and where there's room a key has a side under it.
  const inFrame = rows - (border === 'none' || border === 'bar' ? 1 : 2) - gap - 5 - choices - (choices === 1 && rows >= 16 ? 1 : 0);
  if (rows >= 10 && inFrame >= 3) return {rows: inFrame, framed: true};
  return {rows: Math.max(1, rows - 3 - choices - (rows < 10 ? 0 : 1)), framed: false};
}

export interface CardFrameProps {
  decision: Pick<Decision<string>, 'visible' | 'active' | 'waiting'>;
  title: string;
  titleRight?: readonly Span[];
  /** The colour of the frame. */
  tone?: Tone;
  /** False in a low window. */
  framed?: boolean;
  children: ReactNode;
}

/** Around everything that asks for a yes. While someone is typing it waits in one row, and leaves the keys alone. */
export function CardFrame({decision: {visible, active, waiting}, title, titleRight = [], tone = 'accent', framed = true, children}: CardFrameProps) {
  const {icons, border, gap} = useTheme();
  const isOpen = border === 'none' || border === 'bar';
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
      <Box border={framed || 'none'} tone={tone} title={title} titleRight={[...count, ...titleRight]} marginBottom={framed && isOpen ? 1 : 0}>
        <Box flexDirection="column" marginTop={framed ? gap : 0}>{children}</Box>
      </Box>
      {framed && hints.length > 0 && <KeyHints hints={hints} />}
    </Box>
  );
}
