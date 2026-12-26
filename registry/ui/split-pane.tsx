// slashtui split-pane 0.1.0 https://slashui.dev/docs/split-pane
import {FocusScope, useLog, usePane, useTheme, useWidth} from '@slashtui/core';
import type {ReactNode} from 'react';
import {Box} from './box.js';
import {Text} from './text.js';

export interface SplitPaneProps {
  left: ReactNode;
  right: ReactNode;
  leftTitle?: string;
  rightTitle?: string;
  /** How much of the width the left one gets, from 0 to 1. */
  ratio?: number;
  /** Cells each of them has at least. */
  minLeft?: number;
  minRight?: number;
  /** In a window narrower than this, one shows at a time. `standard` starts at 60 columns and `wide` at 101. */
  collapseBelow?: 'standard' | 'wide';
  /** Gives the keys to one of them when it changes. */
  focusedPane?: 'left' | 'right';
  /** Rows, with the frame and the title. Without it they're as high as what's in them. */
  height?: number;
}

/** Two things next to each other. The one with the bright frame has the keys, and Tab goes to the other. */
export function SplitPane({left, right, leftTitle, rightTitle, ratio = 0.4, minLeft = 24, minRight = 32, collapseBelow = 'wide', focusedPane, height}: SplitPaneProps) {
  const {full, name} = useWidth();
  const isLines = useLog(null);
  const alone = name === 'compact' || (name === 'standard' && collapseBelow === 'wide') || full < minLeft + 1 + minRight;
  const leftWidth = alone ? full : Math.min(Math.max(Math.round((full - 1) * ratio), minLeft), full - 1 - minRight);
  const panes = [
    {id: 'left', inside: left, title: leftTitle, other: rightTitle, width: leftWidth},
    {id: 'right', inside: right, title: rightTitle, other: leftTitle, width: alone ? full : full - 1 - leftWidth},
  ];
  return (
    <Box flexDirection={isLines ? 'column' : 'row'} gap={alone || isLines ? 0 : 1} flexShrink={0}>
      {panes.map(({id, inside, other, ...size}) => (
        <FocusScope key={id} pane autoFocus={id === focusedPane}>
          {isLines ? <Spoken title={size.title}>{inside}</Spoken> : <Pane {...size} height={height} alone={alone} other={other}>{inside}</Pane>}
        </FocusScope>
      ))}
    </Box>
  );
}

/** Someone who listens hears the name of the one that has the keys. */
function Spoken({title, children}: {title?: string; children: ReactNode}) {
  const {current} = usePane();
  return <>{current && title && <Text>{title}</Text>}{children}</>;
}

function Pane({title, other, width, height, alone, children}: {title?: string; other?: string; width: number; height?: number; alone: boolean; children: ReactNode}) {
  const {focused, current} = usePane();
  const {border} = useTheme();
  return (
    <Box
      border={border === 'none' ? 'rounded' : border} // the frame says which pane has the keys
      focused={focused}
      title={title}
      titleRight={alone && other ? [{text: `tab ${other}`, tone: 'muted'}] : undefined}
      width={width}
      height={height}
      display={alone && !current ? 'none' : 'flex'}
    >
      <Box flexDirection="column" flexGrow={1} overflow="hidden">{children}</Box>
    </Box>
  );
}
