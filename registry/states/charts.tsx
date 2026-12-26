import {noise} from '@slashtui/core';
import {ActivityLanes} from '../ui/activity-lanes.js';
import {ActivityMap} from '../ui/activity-map.js';
import {BeforeAfter} from '../ui/before-after.js';
import {ChartTitle} from '../ui/chart-title.js';
import {DotHistogram} from '../ui/dot-histogram.js';
import {Stack} from '../ui/stack.js';
import {UsageChart} from '../ui/usage-chart.js';
import {hard, type States} from './kit.js';

const numbers = (seed: number, length = 200) => Array.from({length}, (_, i) => Math.round(noise(i / 7, seed) * 90_000));
const bad = [Number.NaN, -5, Infinity];

export const states: States = {
  'an area': {part: 'usage-chart', app: <UsageChart title="1.2M" note="tokens today" data={numbers(2)} labels={['09:00', '12:00', '15:00', '18:00']} />, keeps: ['1.2M', 'tokens today', '09:00', '18:00'], spoken: ['1.2M tokens today: highest']},
  bars: {part: 'usage-chart', app: <UsageChart note="tokens an hour" shape="bars" data={[3, 9, 1, 0, 4, 12, 7]} height={5} />, keeps: ['tokens an hour', '12']},
  'nothing yet, one number, all zeros, and numbers that are none': {part: 'usage-chart', app: (
    <Stack>
      <UsageChart title="Nothing" height={2} data={[]} />
      <UsageChart title="One" height={2} data={[5]} />
      <UsageChart title="Zeros" height={2} data={[0, 0, 0]} />
      <UsageChart title="Broken" height={2} data={bad} shape="bars" />
    </Stack>
  ), keeps: ['Nothing', 'One', 'Zeros', 'Broken']},
  lanes: {part: 'activity-lanes', app: <ActivityLanes title="67" note="runs an hour" line={numbers(1)} lanes={[{label: 'Prompts', values: numbers(3)}, {label: 'Tools', values: numbers(4)}, {label: 'Edits', values: numbers(5, 9)}]} labels={['19:30', '20:00', '20:15']} />, keeps: ['67', 'Prompts', 'Tools', 'Edits', '20:15'], spoken: ['67 runs an hour: highest']},
  'lanes without numbers': {part: 'activity-lanes', app: <ActivityLanes title="0" line={[]} lanes={[{label: 'Prompts', values: []}, {label: 'Tools', values: bad}]} />, keeps: ['Prompts', 'Tools']},
  'a year': {part: 'activity-map', app: <ActivityMap title="This year" note="runs a day" weekday={3} days={numbers(6, 368)} />, keeps: ['This year']},
  'three days': {part: 'activity-map', app: <Stack><ActivityMap title="New here" weekday={1} days={[1, 0, 4]} /><ActivityMap title="Nobody" days={[]} /><ActivityMap title="Broken" days={bad} /></Stack>, keeps: ['New here', 'Nobody', 'Broken']},
  'two weeks of work': {part: 'before-after', app: <BeforeAfter rows={[{label: '9:00', before: 80, after: 170}, {label: '10:00', before: 900, after: 1}, {label: '11:00', before: 0, after: 1000}]} showValues />, keeps: ['Before', 'After', '10:00', '900', '1k'], spoken: ['10:00: 900 before, 1 after']},
  'nothing to compare': {part: 'before-after', app: <Stack><BeforeAfter rows={[]} /><BeforeAfter rows={[{label: hard, before: Number.NaN, after: Infinity}]} /></Stack>, foreign: true, keeps: ['Before', 'After'], spoken: ['0 before, 0 after']},
  seats: {part: 'dot-histogram', app: <DotHistogram title="14" note="of 21 seats used, by team" groups={[{label: 'A', value: 2, total: 3}, {label: 'B', value: 4, total: 8}, {label: 'C', value: 8, total: 10}]} />, keeps: ['14', 'seats used', 'each dot is 2'], spoken: ['B: 4 of 8']},
  'more groups than fit': {part: 'dot-histogram', app: <DotHistogram groups={Array.from({length: 90}, (_, i) => ({label: `Team ${i}`, value: i % 5}))} />, keeps: ['more groups'], spoken: ['Team 7: 2']},
  'no groups': {part: 'dot-histogram', app: <DotHistogram title="0" groups={[]} />, keeps: ['0'], spoken: ['0: nothing yet']},
  'the row above a chart': {part: 'chart-title', foreign: true, app: <Stack gap={0}><ChartTitle title="1.2M" note="tokens today" right="highest 92k" /><ChartTitle title={hard.repeat(3)} note="never seen" right="right" /><ChartTitle note="Only a note" /></Stack>, keeps: ['1.2M', 'highest 92k', 'Only a note']},
};
