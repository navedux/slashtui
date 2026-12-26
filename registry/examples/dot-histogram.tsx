// slashtui dot-histogram-demo 0.1.0 https://slashui.dev/docs/dot-histogram
import {DotHistogram, type DotHistogramProps} from '../ui/dot-histogram.js';

const total = [2, 3, 3, 2, 3, 3, 4, 3, 4, 3, 4, 4, 5, 4, 5, 5, 5, 6, 6, 6, 7, 8, 7, 8];
const groups = total.map((seats, i) => ({label: `Team ${i + 1}`, value: Math.min(seats, 2 + Math.round(i / 9)), total: seats}));
const used = groups.reduce((sum, {value}) => sum + value, 0);

export function DotHistogramDemo({height = 8}: Partial<DotHistogramProps>) {
  return <DotHistogram groups={groups} title={String(used)} note={`of ${total.reduce((sum, seats) => sum + seats)} seats used, by team`} height={height} />;
}
