// slashtui dot-title 0.1.0 https://slashui.dev/docs/dot-title
import {drawDots, joinSpans, letterDots, useCapabilities, useFrame, useLog, useTheme, useWidth} from '@slashtui/core';
import {useMemo} from 'react';
import {Box} from './box.js';
import {Line, Text} from './text.js';

export interface DotTitleProps {
  /** A word or two: a to z, 0 to 9 and `. - / !`. */
  children: string;
  /** Rows, at most. A long word is as high as its width allows. */
  height?: number;
  /** A light that passes over the letters. */
  shine?: boolean;
}

/** Big lettering for the first second of your app. Log: the words. */
export function DotTitle({children, height = 8, shine = true}: DotTitleProps) {
  const {unicode, draw} = useTheme();
  const {still, rows: window} = useCapabilities();
  const width = useWidth().columns - 4;
  const frame = useFrame(shine);
  const most = Math.min(height, window - 6);
  const rows = useMemo(() => {
    const letters = letterDots(children, width * 2, Math.max(1, most) * 4);
    return drawDots(Math.ceil(letters.width / 2), Math.ceil(letters.height / 4), letters.isOn, !unicode);
  }, [children, width, most, unicode]);
  if (useLog({to: 'stdout', text: children})) return null;
  // Under three rows nobody can read it.
  if (rows.length < 3 || most < 3) return <Box paddingX={2} flexShrink={0}><Text bold truncate="end" maxWidth={width}>{children}</Text></Box>;

  const at = (frame * 1.6) % (width * 2);
  const tone = (x: number, y: number) => (!shine || still || Math.abs(at - x - y) < 7 ? draw : 'accentMid');
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      {rows.map((row, y) => <Line key={y} spans={joinSpans(Array.from(row, (text, x) => ({text, tone: tone(x, y)})))} />)}
    </Box>
  );
}
