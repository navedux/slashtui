// slashtui activity-lanes 0.1.0 https://slashui.dev/docs/activity-lanes
import {amount, drawDots, formatCount, joinSpans, oneLine, padText, resample, spreadLabels, textWidth, useLog, useTheme, useWidth, type Tone} from '@slashtui/core';
import {Box} from './box.js';
import {ChartTitle} from './chart-title.js';
import {Line, Text} from './text.js';

export interface Lane {
  label: string;
  /** Oldest first. All lanes cover the same time as the line. */
  values: readonly number[];
  tone?: Tone;
}

export interface ActivityLanesProps {
  /** The line above the lanes, oldest first. */
  line: readonly number[];
  lanes: readonly Lane[];
  title?: string;
  note?: string;
  /** Rows for the line. */
  height?: number;
  /** Under all of it: the time, from start to end. */
  labels?: readonly string[];
}

const tones: Tone[] = ['info', 'warning', 'success', 'keyword'];
const thickness = [' ', '▏', '▎', '▍', '▌', '▋', '▊', '▉', '█'];
const plain = [' ', '.', '.', ':', ':', '+', '+', '#', '#'];

/** One line, and what was going on under it, all on the same clock. Log: the busiest moment of each lane. */
export function ActivityLanes({line, lanes, title, note, height = 5, labels = []}: ActivityLanesProps) {
  const {icons, unicode, gap, draw} = useTheme();
  const width = useWidth().columns - 4;
  const most = (values: readonly number[]) => Math.max(0, ...values.map(amount));
  if (useLog(`[info] ${[title, note].filter(Boolean).join(' ') || 'Activity'}: ${[`highest ${formatCount(most(line))}`, ...lanes.map(({label, values}) => `${label} up to ${formatCount(most(values))}`)].join(', ')}`)) return null;

  const names = Math.min(Math.floor(width / 3), Math.max(0, ...lanes.map(({label}) => textWidth(oneLine(label)))) + 2);
  const room = Math.max(1, width - names);
  const top = most(line) || 1;
  const points = resample(line, room * 2 + 1).map(value => Math.round((1 - value / top) * (height * 4 - 1)));
  const isOn = (x: number, y: number) => {
    const [a, b] = [points[x]!, points[x + 1]!];
    return y >= Math.min(a, b) && y <= Math.max(a, b);
  };
  const rows = line.length === 0 ? Array<string>(height).fill(' '.repeat(room)) : drawDots(room, height, isOn, !unicode);
  const under = (x: number, row: number) => line.length > 0 && Math.max(points[x * 2]!, points[x * 2 + 1]!) < row * 4;
  const signs = unicode ? thickness : plain;
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <ChartTitle title={title} note={note} />
      {rows.map((row, y) => (
        <Line key={y} spans={joinSpans([{text: ' '.repeat(names)}, ...Array.from(row, (sign, x) => (sign !== ' ' ? {text: sign, tone: draw} : under(x, y) ? {text: icons.hatch, tone: 'accentLow' as const} : {text: ' '}))])} />
      ))}
      {lanes.map(({label, values, tone}, i) => {
        const highest = most(values) || 1;
        const cells = resample(values, room).map(value => signs[value === 0 ? 0 : Math.max(1, Math.round((value / highest) * 8))]!);
        return (
          <Box key={i} marginTop={gap}>
            <Line spans={[{text: `${padText(oneLine(label), names - 2, {ascii: !unicode})}  `, tone: 'muted'}, {text: cells.join(''), tone: tone ?? tones[i % tones.length]}]} />
          </Box>
        );
      })}
      {labels.length > 0 && <Box marginTop={gap} paddingLeft={names}><Text tone="muted">{spreadLabels(labels, room) || ' '}</Text></Box>}
    </Box>
  );
}
