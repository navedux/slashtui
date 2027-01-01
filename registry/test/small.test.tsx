import {keys, openApp} from '@slashtui/core/testing';
import {useHints} from '@slashtui/core';
import type {ReactNode} from 'react';
import {describe, expect, test} from 'vitest';
import {noop} from '../states/kit.js';
import {Box} from '../ui/box.js';
import {DiffApproval} from '../ui/diff-approval.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PlanList} from '../ui/plan-list.js';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {Transcript} from '../ui/transcript.js';
import {crooked} from './grid.js';

process.setMaxListeners(0);

const running = {id: 'tools', kind: 'tools' as const, calls: Array.from({length: 200}, (_, i) => ({id: String(i), name: 'Run', summary: `job ${i}`, status: 'running' as const}))};
const steps = Array.from({length: 9}, (_, i) => ({id: String(i), label: `Step ${i + 1}`, status: i < 3 ? 'done' as const : i === 3 ? 'active' as const : 'todo' as const}));
const Status = () => <TokenStatusBar hints={useHints()} model="atlas-2" contextUsed={36_000} contextLimit={200_000} />;

const flat = (card: ReactNode) => (
  <>
    <Transcript entries={[running]}><PlanList title="Plan" items={steps} /></Transcript>
    {card}
    <PromptBox onSubmit={noop} />
    <Status />
  </>
);
const nested = (card: ReactNode) => (
  <Box flexDirection="column">
    <Box flexDirection="column">
      <Transcript entries={[running]}><Box><PlanList title="Plan" items={steps} /></Box></Transcript>
    </Box>
    <Box flexDirection="column">
      <Box flexDirection="column">{card}</Box>
      <PromptBox onSubmit={noop} />
    </Box>
    <Status />
  </Box>
);

const lines = Array.from({length: 40}, (_, i) => `echo line-${String(i + 1).padStart(2, '0')}`);
const command = <PermissionCard title="Run this command?" action={lines.join('\n')} rule="echo" details={['Runs in ~/shop']} onDecision={noop} />;
const edit = (
  <DiffApproval
    filename="src/pay/charge.ts"
    before={lines.join('\n')}
    after={lines.map(line => `${line} again`).join('\n')}
    rule="edits in src/pay"
    onEdit={noop}
    onDecision={noop}
  />
);

const sizes = [[80, 24], [48, 16], [80, 10], [80, 9], [48, 8]] as [number, number][];
const layouts = {flat, nested};
const cases = sizes.flatMap(size => (['flat', 'nested'] as const).map(layout => ({size, layout, name: `${size.join(' by ')}, ${layout}`})));

/** What someone sees: rows of the window, without the frame. */
const inside = (rows: string[]) => rows.map(row => row.replaceAll(/[│]/g, ' ').trim());

describe.concurrent('a card taller than the window', () => {
  test.concurrent.each(cases)('a command: $name', async ({size, layout}) => {
    const app = await openApp(layouts[layout](command), {size});
    const rows = app.screen();
    expect(crooked(rows)).toEqual([]);
    const seen = inside(rows).join('\n');
    if (size[1] >= 10) expect(seen).toContain('Run this command?');
    expect(seen).toContain('echo line-01');
    expect(seen).toMatch(/more lines to read first/);
    for (const choice of ['Allow once', 'Allow echo for this session', 'Always allow echo', 'Deny']) expect(seen).toContain(choice);
    // "Yes" stays off until the last line was on screen.
    await app.press(750, keys.enter);
    expect(app.screen().join('\n')).toContain('Allow once');
    for (let i = 0; i < 60 && !app.screen().join('\n').includes('echo line-40'); i++) await app.press(keys.pageDown);
    const end = inside(app.screen()).join('\n');
    expect(end).toContain('echo line-40');
    expect(end).toContain('Deny');
    await app.stop();
  });

  test.concurrent.each(cases)('an edit: $name', async ({size, layout}) => {
    const app = await openApp(layouts[layout](edit), {size});
    const rows = app.screen();
    expect(crooked(rows)).toEqual([]);
    const seen = inside(rows).join('\n');
    if (size[1] >= 10) {
      expect(seen).toContain('Edit src/pay/charge.ts');
      expect(seen).toContain('echo line-01');
    }
    for (const choice of ['Approve', 'Reject', 'Open in editor', 'Always allow edits in src/pay']) expect(seen).toContain(choice);
    if (size[0] >= 80) expect(seen).toMatch(/Approve {3,5}Reject {3,5}Open in editor {3,5}Always allow/); // all in one row
    await app.stop();
  });
});

test('at 8 rows by 40 columns a risky command still says so', async () => {
  const action = Array.from({length: 6}, (_, i) => `echo line${i}`).join('\n');
  const app = await openApp(<><PermissionCard title="Run this command?" risk="high" rule="echo" action={action} onDecision={noop} /><PromptBox onSubmit={noop} /></>, {size: [40, 8]});
  const seen = app.screen().join('\n');
  for (const words of ['High risk', 'echo line0', 'to read first', 'Deny']) expect(seen).toContain(words);
  await app.stop();
});

describe.concurrent('without a card', () => {
  test.concurrent.each(cases)('the prompt stays, and a plan gives way before it: $name', async ({size, layout}) => {
    const app = await openApp(layouts[layout](null), {size});
    const rows = app.screen();
    expect(crooked(rows)).toEqual([]);
    const seen = inside(rows).join('\n');
    expect(seen).toContain('❯ Ask for a change');
    expect(rows.filter(row => row.includes('╭'))).toHaveLength(1);
    if (size[1] >= 10) {
      expect(seen).toContain('18% context'.slice(0, size[0] < 60 ? 0 : undefined));
      expect(seen).toContain('Step 4'); // the current one
      expect(seen).toContain('job 199');
    }
    // The answer never disappears behind the plan.
    if (size[1] >= 16) expect(rows.filter(row => row.includes('job')).length).toBeGreaterThanOrEqual(3);
    await app.press('a', keys.altEnter, 'b', keys.altEnter, 'c');
    expect(inside(app.screen()).join('\n')).toMatch(/c\b/);
    expect(crooked(app.screen())).toEqual([]);
    await app.stop();
  });
});
