// slashtui activity-map 0.1.0 https://slashui.dev/docs/activity-map
import {amount, formatCount, joinSpans, shade, useLog, useTheme, useWidth} from '@slashtui/core';
import {Box} from './box.js';
import {ChartTitle} from './chart-title.js';
import {Line} from './text.js';

export interface ActivityMapProps {
  /** One number for each day, oldest first. The last one is today. */
  days: readonly number[];
  /** Which row today is in, from 0 to 6. */
  weekday?: number;
  title?: string;
  note?: string;
  /** What counts as a full day. Without it, the busiest one. */
  max?: number;
}

/** One square a day, one column a week. A narrow window shows fewer weeks. Log: the total and the busiest day. */
export function ActivityMap({days, weekday = 6, title, note, max}: ActivityMapProps) {
  const theme = useTheme();
  const width = useWidth().columns - 4;
  const total = days.reduce((sum, day) => sum + amount(day), 0);
  const most = Math.max(0, ...days.map(amount));
  if (useLog(`[info] ${title ?? 'Activity'}: ${formatCount(total)} in ${days.length} days, ${formatCount(most)} on the busiest`)) return null;

  const today = Math.max(0, Math.min(6, Math.round(amount(weekday))));
  const all = Math.ceil((days.length + 6 - today) / 7);
  const weeks = Math.min(all, Math.floor((width + 1) / 2));
  const legend = [0, 0.3, 0.6, 1].map(share => shade(theme, share).text).join('');
  const square = (week: number, day: number) => {
    const at = days.length - 1 - today + day - (weeks - 1 - week) * 7;
    const count = days[at];
    return [count === undefined ? {text: ' '} : shade(theme, amount(count) / (max || most || 1)), {text: week < weeks - 1 ? ' ' : ''}];
  };
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <ChartTitle title={title} note={note} right={theme.edge('accent') ? undefined : `less ${legend} more`} />
      {Array.from({length: 7}, (_, day) => <Line key={day} spans={joinSpans(Array.from({length: weeks}, (__, week) => square(week, day)).flat())} />)}
    </Box>
  );
}
