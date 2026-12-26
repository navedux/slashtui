// slashtui activity-map-demo 0.1.0 https://slashui.dev/docs/activity-map
import {noise} from '@slashtui/core';
import {ActivityMap, type ActivityMapProps} from '../ui/activity-map.js';

/** One number for each day of a year. Yours come from your git history, or from your agent. */
const days = Array.from({length: 368}, (_, day) => {
  const isWeekend = day % 7 > 4;
  return Math.round(24 * noise(day * 3, 2) ** 1.4 * noise(day / 28, 3) * (isWeekend ? 0.4 : 1.6));
});

export function ActivityMapDemo({title = 'This year', note = 'runs a day'}: Partial<ActivityMapProps>) {
  return <ActivityMap days={days} weekday={3} title={title} note={note} />;
}
