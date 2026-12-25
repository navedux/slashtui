import {defineTheme, textWidth, type Border} from '@slashtui/core';
import {keys, openApp} from '@slashtui/core/testing';
import {expect, test} from 'vitest';
import {states as approvals} from '../states/approvals.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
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

test('a narrow status row drops keys or facts, never both for the same room', async () => {
  const hints = [{keys: 'esc', label: 'stop'}, {keys: 'ctrl+o', label: 'full history'}];
  const app = await openApp(<TokenStatusBar status="working" startedAt={Date.now()} hints={hints} contextUsed={6} contextLimit={200} />, {size: [48, 10]});
  expect(app.rows()).toEqual([expect.stringMatching(/^ {2}Working 0s {4}esc stop .*3%$/)]);
  await app.stop();
});
