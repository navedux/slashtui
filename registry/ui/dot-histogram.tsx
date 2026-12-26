// slashtui dot-histogram 0.1.0 https://slashui.dev/docs/dot-histogram
import {amount, joinSpans, useLog, useTheme, useWidth, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {ChartTitle} from './chart-title.js';
import {Line, Text} from './text.js';

export interface DotGroup {
  label: string;
  /** How many there are. */
  value: number;
  /** How many there could be. The difference is drawn hollow. */
  total?: number;
}

export interface DotHistogramProps {
  groups: readonly DotGroup[];
  title?: string;
  note?: string;
  /** Dots on top of each other, at most. With more in a group, each dot stands for several. */
  height?: number;
}

/** Every dot is one thing, and a hollow one is free. One column for each group. Log: a line for each group. */
export function DotHistogram({groups, title, note, height = 8}: DotHistogramProps) {
  const {icons, unicode, draw} = useTheme();
  const width = useWidth().columns - 4;
  const text = groups.map(({label, value, total}) => `${label}: ${amount(value)}${total === undefined ? '' : ` of ${amount(total)}`}`).join('\n');
  if (useLog({to: 'stdout', text: text || `${[title, note].filter(Boolean).join(' ') || 'Groups'}: nothing yet`})) return null;

  const shown = groups.slice(0, Math.floor((width + 1) / 2));
  const most = Math.max(0, ...groups.flatMap(({value, total}) => [amount(value), amount(total)]));
  const each = Math.max(1, Math.ceil(most / height));
  const rows = Math.min(height, Math.ceil(most / each));
  const [full, free] = unicode ? ['●', '○'] : ['#', 'o'];
  const dot = ({value, total}: DotGroup, row: number): Span => {
    if (row < Math.ceil(amount(value) / each)) return {text: full, tone: draw};
    return row < Math.ceil(amount(total) / each) ? {text: free, tone: 'subtle'} : {text: ' '};
  };
  const facts = [each > 1 && `each dot is ${each}`, shown.length < groups.length && `${groups.length - shown.length} more groups`].filter(Boolean).join(` ${icons.dot} `);
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <ChartTitle title={title} note={note} />
      {Array.from({length: rows}, (_, i) => <Line key={i} spans={joinSpans(shown.flatMap(group => [dot(group, rows - 1 - i), {text: ' '}]))} />)}
      <Text tone="subtle">{icons.line.repeat(width)}</Text>
      {facts && <Text tone="muted" truncate="end" maxWidth={width}>{facts}</Text>}
    </Box>
  );
}
