// slashtui chart-title 0.1.0 https://slashui.dev/docs/chart-title
import {oneLine, textWidth, truncateText, useTheme, useWidth} from '@slashtui/core';
import {Box} from './box.js';
import {Text} from './text.js';

export interface ChartTitleProps {
  /** A number, or what the chart is about. */
  title?: string;
  /** What it means, quieter. */
  note?: string;
  /** On the right, like the highest value. */
  right?: string;
}

/** The row above every chart: `1.2M  tokens today`. In a narrow place the note is cut first, then the right side goes. */
export function ChartTitle({title = '', note = '', right = ''}: ChartTitleProps) {
  const {gap, unicode} = useTheme();
  const {columns} = useWidth();
  const room = columns - 4;
  const cut = (text: string, width: number) => (width < 4 ? '' : truncateText(oneLine(text), width, {ascii: !unicode}));
  const name = cut(title, room);
  const left = room - textWidth(name);
  const side = right && textWidth(right) + 2 <= left ? right : '';
  const words = cut(note, left - (name ? 2 : 0) - (side ? textWidth(side) + 2 : 0));
  if (!name && !words && !side) return null;
  return (
    <Box width={room} justifyContent="space-between" marginBottom={gap}>
      <Text wrap="truncate"><Text bold>{name}</Text><Text tone="muted">{`${name && words ? '  ' : ''}${words}`}</Text></Text>
      {side && <Text tone="muted">{side}</Text>}
    </Box>
  );
}
