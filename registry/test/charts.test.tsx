import {textWidth} from '@slashtui/core';
import {openApp, runAsLog, type OpenApp} from '@slashtui/core/testing';
import {afterEach, describe, expect, test} from 'vitest';
import {hard} from '../states/kit.js';
import {theme as highContrast} from '../themes/high-contrast.js';
import {ActivityLanes} from '../ui/activity-lanes.js';
import {ActivityMap} from '../ui/activity-map.js';
import {AgentHealth} from '../ui/agent-health.js';
import {AgentRun, type RunStep} from '../ui/agent-run.js';
import {BeforeAfter} from '../ui/before-after.js';
import {ChartTitle} from '../ui/chart-title.js';
import {ContextMeter} from '../ui/context-meter.js';
import {DotHistogram} from '../ui/dot-histogram.js';
import {Progress} from '../ui/progress.js';
import {UsageChart} from '../ui/usage-chart.js';

let app: OpenApp;
afterEach(() => app?.stop());
const bad = [Number.NaN, -5, Infinity, -Infinity];

describe('numbers that are none', () => {
  const start = 1_700_000_000_000;
  test.each(Object.entries({
    'usage-chart': <UsageChart data={bad} />,
    'usage-chart as bars': <UsageChart data={bad} shape="bars" max={0} />,
    'activity-lanes': <ActivityLanes line={bad} lanes={[{label: 'A', values: bad}]} />,
    'activity-map': <ActivityMap days={bad} weekday={99} />,
    'before-after': <BeforeAfter rows={[{label: 'A', before: Number.NaN, after: -3}]} showValues />,
    'dot-histogram': <DotHistogram groups={[{label: 'A', value: Number.NaN, total: -1}]} />,
    'context-meter': <ContextMeter parts={[{label: 'A', tokens: Number.NaN}]} limit={0} />,
    'agent-run': <AgentRun steps={[{label: 'A', startedAt: start, endedAt: start - 5000}]} />,
  }))('%s says nothing strange about them', async (_name, chart) => {
    app = await openApp(chart);
    expect(app.text()).not.toMatch(/NaN|Infinity|undefined|-\d/);
    const {out, err} = await runAsLog(chart, {ms: 40});
    expect(out + err).not.toMatch(/NaN|Infinity|undefined|-\d/);
  });
});

test('seven days are seven bars, as wide as there is room for', async () => {
  app = await openApp(<UsageChart data={[3, 9, 1, 2, 4, 12, 7]} shape="bars" height={4} />);
  expect(app.rows().at(-1)!.trim().split(/ +/)).toHaveLength(7);
});

test.each([40, 48, 80, 160])('a name in any script keeps its row straight at %i columns', async columns => {
  const start = 1_700_000_000_000;
  app = await openApp(
    <>
      <AgentRun steps={[{label: hard, startedAt: start, endedAt: start + 90_000}, {label: 'Read', startedAt: start, endedAt: start + 90_000}]} />
      <BeforeAfter rows={[{label: hard, before: 1, after: 9}, {label: 'Read', before: 1, after: 9}]} showValues />
      <ActivityLanes line={[1, 2]} lanes={[{label: hard, values: [1, 1]}, {label: 'Read', values: [1, 1]}]} />
    </>,
    {size: [columns, 60]},
  );
  const rows = app.rows().filter(row => /[█]/.test(row)).map(row => textWidth(row.trimEnd()));
  expect(rows.length).toBe(6);
  for (let i = 0; i < rows.length; i += 2) expect(rows[i]).toBe(rows[i + 1]);
});

test.each(Object.entries({
  'a chart': <UsageChart data={[1, 2, 3]} />,
  'two sets': <BeforeAfter rows={[{label: 'A', before: 1, after: 2}]} />,
  'a bar': <Progress value={50} />,
  'a map': <ActivityMap days={[1, 2, 3]} />,
}))('high contrast never turns the blocks of %s inside out', async (_name, chart) => {
  app = await openApp(chart, {theme: highContrast});
  expect(app.text()).toMatch(/[█■]/);
  expect(app.bytes()).not.toMatch(/\x1b\[7m/);
});

test('an empty chart keeps its height, so nothing jumps when the first number arrives', async () => {
  app = await openApp(<UsageChart data={[]} title="Tokens" height={6} labels={['now']} />);
  const before = app.screen().findIndex(row => row.includes('now'));
  await app.stop();
  app = await openApp(<UsageChart data={[4]} title="Tokens" height={6} labels={['now']} />);
  expect(app.screen().findIndex(row => row.includes('now'))).toBe(before);
});

test('in a narrow place the title stays, then the right side, then the note', async () => {
  app = await openApp(<ChartTitle title="1.2M" note="tokens in the whole week so far" right="highest 92k" />, {size: [40, 10]});
  expect(app.text()).toMatch(/^1\.2M {2}tokens.*… +highest 92k/);
});

test('an agent run in a log has one line for each step that ended', async () => {
  const start = Date.now();
  const steps: RunStep[] = [{label: 'Read', startedAt: start, endedAt: start + 1600}, {label: 'Test', startedAt: start, endedAt: start + 4100, failed: true}, {label: 'Edit', startedAt: start}];
  const {out, err} = await runAsLog(<AgentRun steps={steps} />, {ms: 60});
  expect(out).toBe('');
  expect(err).toBe('[ok] Read 1.6s\n[error] Test 4.1s\n');
});

test('health shows the newest runs when there are more than fit', async () => {
  app = await openApp(<AgentHealth agents={[{name: 'Support', runs: [...Array<'failed'>(300).fill('failed'), ...Array<'ok'>(100).fill('ok')]}]} />, {env: {SLASHTUI_ASCII: '1'}, size: [48, 20]});
  expect(app.text()).toContain('25%');
  expect(app.rows().at(-1)!.trim()).toMatch(/^-+$/);
});
