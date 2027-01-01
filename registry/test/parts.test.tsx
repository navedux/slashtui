import {defineTheme, textWidth, type Border} from '@slashtui/core';
import {keys, openApp} from '@slashtui/core/testing';
import {describe, expect, test} from 'vitest';
import {states as approvals} from '../states/approvals.js';
import {states as transcript} from '../states/transcript.js';
import {PlanList} from '../ui/plan-list.js';
import {Progress} from '../ui/progress.js';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar, type TokenStatusBarProps} from '../ui/token-status-bar.js';
import {ToolCallTree} from '../ui/tool-call-tree.js';

test.each(['rounded', 'bar'] as Border[])('words in a %s card stop where the status row stops', async border => {
  const app = await openApp(approvals['a risky command']!.app, {theme: defineTheme({name: 'mine', border})});
  const row = app.rows().find(text => text.includes('High risk'))!;
  expect(textWidth(row.slice(0, row.indexOf('High risk') + 9))).toBe(76);
  await app.stop();
});

test('a long answer to "What should it do instead?" stays inside the card, with the cursor at its end', async () => {
  const {app: card, press = []} = approvals['after no']!;
  const app = await openApp(card, {size: [60, 30]});
  const answer = 'keep the old behaviour for carts without a session, and only stop after one retry when the server said it was too slow';
  await app.press(...press, answer, 100);
  const rows = app.rows();
  const words = rows.map(row => row.replaceAll(/[│❯]/g, ' ')).join(' ').replaceAll(/\s+/g, ' ');
  expect(words).toContain(answer);
  expect(rows.filter(row => textWidth(row) > 58)).toEqual([]);
  const {x, row} = app.cursor();
  expect(row.slice(0, x).trimEnd()).toMatch(/too slow$/);
  await app.stop();
});

test('a call that just began shows no time, and then whole seconds', async () => {
  const startedAt = Date.now();
  const app = await openApp(<ToolCallTree calls={[{id: '1', name: 'Run', summary: 'pnpm test', status: 'running', startedAt}]} />);
  expect(app.text()).toMatch(/Run {2}pnpm test$/m);
  await app.press(startedAt + 1300 - Date.now());
  expect(app.text()).toMatch(/pnpm test +1s$/m);
  await app.stop();
});

test('esc in that line goes back to the choices', async () => {
  const {app: card, press = []} = approvals['after no']!;
  const app = await openApp(card);
  await app.press(...press, 'ask me first', keys.esc, 100);
  expect(app.text()).toContain('Approve');
  await app.stop();
});

const hints = [{keys: 'esc', label: 'stop'}, {keys: 'ctrl+o', label: 'full history', everywhere: true}];
const status = async (columns: number, props: TokenStatusBarProps) => {
  const app = await openApp(<TokenStatusBar status="working" startedAt={Date.now()} hints={hints} model="atlas-2" contextLimit={200} {...props} />, {size: [columns, 10]});
  const [row = ''] = app.rows();
  await app.stop();
  return row;
};

describe('the status row', () => {
  test('is silent about context when it is narrow, until that matters', async () => {
    expect(await status(48, {contextUsed: 6})).toBe('  Working 0s    esc stop');
    expect(await status(48, {contextUsed: 166})).toMatch(/^ {2}Working 0s {4}esc stop +! 83% context$/);
  });

  test('keeps your keys, then the facts, then the keys that work everywhere', async () => {
    const many = [{keys: ['up', 'down'], label: 'scroll'}, {keys: ['left', 'right'], label: 'choose'}, {keys: 'enter', label: 'confirm'}, ...hints];
    expect(await status(80, {contextUsed: 6, status: 'idle', hints: many})).toMatch(/^ {2}↑↓ scroll {3}←→ choose {3}↵ confirm {3}esc stop +atlas-2 · 3% context$/);
  });

  test('at 80 columns it still says what the work cost, next to the keys', async () => {
    expect(await status(80, {status: 'idle', contextUsed: 36, costUsd: 0.42})).toMatch(/^ {2}esc stop {3}ctrl\+o full history +\$0\.42 · atlas-2 · 18% context$/);
  });

  test('gives the facts the whole row when an app shows no keys there', async () => {
    const facts = {inputTokens: 31_000, outputTokens: 5200, contextUsed: 36, costUsd: 0.42, branch: 'main', mode: 'plan'};
    expect(await status(80, {...facts, status: 'idle', hints: undefined})).toMatch(/ plan · main · 36\.2k tokens · \$0\.42 · atlas-2 · 18% context$/);
  });

  test('has a meter only when there is room for all of it', async () => {
    expect(await status(80, {contextUsed: 60})).toMatch(/ atlas-2 · 30% context$/);
    expect(await status(94, {contextUsed: 60})).toMatch(/ atlas-2 · ██╱{6} 30% context$/);
  });

  test.each([[64, '18% context'], [80, 'atlas-2 · 18% context'], [94, 'atlas-2 · █╱╱╱╱╱╱╱ 18% context']])('at %i columns the facts stay while the keys change', async (size, facts) => {
    const seen = new Set<string>();
    for (const {app: card, press = []} of [approvals['an edit']!, approvals['after no']!, approvals['while someone types']!, approvals['a risky command']!]) {
      const app = await openApp(card, {size: [size, 30]});
      await app.press(...press, 50);
      const [, right = ''] = app.rows().at(-1)!.trim().split(/ {4,}/);
      seen.add(right);
      await app.stop();
    }
    expect([...seen]).toEqual([facts]);
  });
});

/** The colour codes right before a piece of text. */
const codesBefore = (bytes: string, text: string) => /((?:\x1b\[[\d;]*m)+)$/.exec(bytes.slice(0, bytes.lastIndexOf(text)))?.[1];

test('a risky command has a red title or a red frame, and the command itself is bold', async () => {
  const open = await openApp(approvals['a risky command']!.app, {env: {COLORTERM: 'truecolor'}});
  expect(codesBefore(open.bytes(), 'Run this command?')).toContain(codesBefore(open.bytes(), '! High risk'));
  await open.stop();
  const theme = defineTheme({name: 'framed', border: 'rounded'});
  const app = await openApp(approvals['a risky command']!.app, {theme, env: {COLORTERM: 'truecolor'}});
  const frame = codesBefore(app.bytes(), '╰');
  expect(frame).toBe(codesBefore(app.bytes(), '! High risk'));
  expect(codesBefore(app.bytes(), 'curl -s')).toContain('\x1b[1m');
  await app.stop();
  const safe = await openApp(approvals['a command']!.app, {theme, env: {COLORTERM: 'truecolor'}});
  expect(codesBefore(safe.bytes(), '╰')).not.toBe(frame);
  await safe.stop();
});

test('what a command does is still there at 48 columns, cut to fit', async () => {
  const commands = [{id: 'review', label: 'Review', hint: 'Check the changes before you commit'}, {id: 'reset', label: 'Reset', hint: 'Start over'}];
  const app = await openApp(<PromptBox commands={commands} onSubmit={() => {}} />, {size: [48, 20]});
  await app.press('/re', 50);
  const rows = app.rows().filter(row => /\/re(view|set)/.test(row));
  expect(rows).toEqual([expect.stringMatching(/\/review {4}Check the changes before y.*…$/), expect.stringMatching(/\/reset {5}Start over$/)]);
  expect(textWidth(rows[0]!)).toBe(44); // two cells free on the right, like everything else
  await app.stop();
});

test('ctrl+c on an empty prompt says so in plain words, with nothing beside it', async () => {
  const app = await openApp(<PromptBox commands={[{id: 'review', label: 'Review'}]} onSubmit={() => {}} />, {env: {COLORTERM: 'truecolor'}});
  expect(app.text()).toContain('/ commands');
  await app.press(keys.ctrl('c'), 50);
  expect(app.text()).toContain('Press ctrl+c again to exit');
  expect(app.text()).not.toContain('/ commands');
  await app.stop();
});

test('calls inside calls: all the words start in one column', async () => {
  const app = await openApp(transcript['calls inside calls']!.app);
  const rows = app.rows();
  const starts = ['Look into', 'test/charge', 'Try it', 'pnpm test', 'tries'].map(words => rows.map(row => row.indexOf(words)).find(at => at >= 0));
  expect(new Set(starts).size).toBe(1);
  await app.stop();
});

test('numbers nobody has yet never show as NaN', async () => {
  const app = await openApp(
    <>
      <Progress label="Uploading" value={Number.NaN} />
      <TokenStatusBar inputTokens={Number.NaN} contextUsed={Number.NaN} contextLimit={10} />
      <TokenStatusBar contextUsed={-5} contextLimit={10} />
    </>,
  );
  expect(app.text()).not.toMatch(/NaN|-\d/);
  await app.stop();
});

test.each([1, 2])('the current step always shows, also in a plan of %i rows', async maxVisible => {
  const items = Array.from({length: 5}, (_, i) => ({id: String(i), label: `step ${i + 1}`, status: i < 3 ? 'done' as const : i === 3 ? 'active' as const : 'todo' as const}));
  const app = await openApp(<PlanList items={items} maxVisible={maxVisible} />);
  expect(app.text()).toContain('■ step 4');
  await app.stop();
});

test('what a failed call says is never cut, only counted when it is long', async () => {
  const output = 'Waited 5 seconds for the button "Pay" on /checkout\nsecond\nthird\nfourth';
  const app = await openApp(<ToolCallTree calls={[{id: '1', name: 'Run', summary: 'browser tests', status: 'error', output}]} maxOutputLines={3} />, {size: [44, 12]});
  // The first line takes two rows, so one more fits.
  expect(app.rows().map(row => row.trimEnd())).toEqual([
    '✗ Run  browser tests',
    '    Waited 5 seconds for the button',
    '    "Pay" on /checkout',
    '    second',
    '    2 more lines, ctrl+o',
  ]);
  await app.stop();
});
