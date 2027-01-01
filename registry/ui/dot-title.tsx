// slashui dot-title 0.1.0 https://slashui.dev/docs/dot-title
import {drawDots, joinSpans, letterDots, useCapabilities, useFrame, useLog, useTheme, useWidth} from '@slashtui/core';
import {useMemo} from 'react';
import {Box} from './box.js';
import {Line, Text} from './text.js';

export interface DotTitleProps {
  /** A word or two: a to z, 0 to 9 and `. - / ! ? _ @ + : # & '`. */
  children: string;
  /** What the letters are made of. Slashes look best with 12 rows or more. */
  texture?: 'dots' | 'slashes';
  /** Rows, at most. A long word is as high as its width allows. */
  height?: number;
  /** A light that passes over the letters. */
  shine?: boolean;
}

type IsOn = (x: number, y: number) => boolean;

/** Slashes, and at the edges the signs that fill only the top or the bottom of a cell. */
function drawSlashes(columns: number, rows: number, isOn: IsOn): string[] {
  const signAt = (column: number, row: number) => {
    const half = (from: number) => [0, 1, 2, 3].filter(i => isOn(column * 2 + (i % 2), row * 4 + from + (i >> 1))).length;
    const [top, bottom] = [half(0), half(2)];
    if (top + bottom >= 6) return '/';
    if (top === bottom) return top === 0 ? ' ' : ':';
    return top > bottom ? (top > 2 ? '"' : "'") : bottom > 2 ? ',' : '.';
  };
  return Array.from({length: rows}, (_, row) => Array.from({length: columns}, (_, column) => signAt(column, row)).join(''));
}

/** Big lettering for the first second of your app. Log: the words. */
export function DotTitle({children, texture = 'dots', height = 8, shine = true}: DotTitleProps) {
  const {unicode, draw} = useTheme();
  const {still, rows: window} = useCapabilities();
  const width = useWidth().full - 4;
  const frame = useFrame(shine);
  const most = Math.min(height, window - 6);
  const rows = useMemo(() => {
    const letters = letterDots(children, width * 2, Math.max(1, most) * 4);
    const size = [Math.ceil(letters.width / 2), Math.ceil(letters.height / 4)] as const;
    return texture === 'slashes' ? drawSlashes(...size, letters.isOn) : drawDots(...size, letters.isOn, !unicode);
  }, [children, texture, width, most, unicode]);
  if (useLog({to: 'stdout', text: children})) return null;
  // Under three rows nobody can read it.
  if (rows.length < 3 || most < 3) return <Box paddingX={2} flexShrink={0}><Text bold truncate="end" maxWidth={width}>{children}</Text></Box>;

  const at = (frame * 1.6) % (width * 2);
  const tone = (x: number, y: number) => (shine && !still && Math.abs(at - x - y) < 5 ? 'default' : draw);
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      {rows.map((row, y) => <Line key={y} spans={joinSpans(Array.from(row, (text, x) => ({text, tone: tone(x, y)})))} />)}
    </Box>
  );
}
