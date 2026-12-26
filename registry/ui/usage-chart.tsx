// slashui usage-chart 0.1.0 https://slashui.dev/docs/usage-chart
import {columnRows, formatCount, highest, resample, spreadLabels, useLog, useTheme, useWidth} from '@slashtui/core';
import {Box} from './box.js';
import {ChartTitle} from './chart-title.js';
import {Text} from './text.js';

export interface UsageChartProps {
  /** Oldest first. Any number of them: they're fitted to the width, and a peak always stays. */
  data: readonly number[];
  shape?: 'area' | 'bars';
  title?: string;
  note?: string;
  /** Rows for the chart itself. */
  height?: number;
  /** The top of the chart. Without it, the highest value. */
  max?: number;
  /** Under the chart, from start to end: the hours, or the days. */
  labels?: readonly string[];
  format?(value: number): string;
}

/** Anything that goes up and down over time. Log: the highest value, each time there is a new one. */
export function UsageChart({data, shape = 'area', title, note, height = 8, max, labels = [], format = formatCount}: UsageChartProps) {
  const {unicode, draw} = useTheme();
  const width = useWidth().columns - 4;
  const peak = highest(data);
  const name = [title, note].filter(Boolean).join(' ') || 'Usage';
  if (useLog(`[info] ${name}: ${data.length === 0 ? 'nothing yet' : `highest ${format(peak)}`}`, {about: note, high: peak})) return null;

  const bars = Math.max(1, Math.min(data.length, Math.floor((width + 1) / 3)));
  const each = Math.floor((width + 1) / bars); // a bar, and a cell of air
  const values = shape === 'bars' ? resample(data, bars).flatMap(value => [...Array<number>(each - 1).fill(value), 0]) : resample(data, width);
  const rows = columnRows(values.slice(0, width), height, max ?? peak, !unicode);
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <ChartTitle title={title} note={note} right={peak > 0 ? `highest ${format(peak)}` : undefined} />
      {/* The top is the brightest, because that's where the news is. */}
      {rows.map((row, i) => <Text key={i} tone={i < height / 3 ? draw : i < (2 * height) / 3 ? 'accentMid' : 'accentLow'}>{row}</Text>)}
      {labels.length > 0 && <Text tone="muted">{spreadLabels(labels, width) || ' '}</Text>}
    </Box>
  );
}
