import {keys, openApp, runAsLog, type OpenApp} from '@slashtui/core/testing';
import {describe, expect, test} from 'vitest';
import {AgentTurn} from '../blocks/agent-turn.js';
import {pointed} from './pointed.js';

process.setMaxListeners(0);

async function until(app: OpenApp, text: string) {
  for (let i = 0; i < 200; i++) {
    if (app.screen().join('\n').includes(text)) return;
    await app.press(50);
  }
  throw new Error(`"${text}" never came. On screen:\n${app.screen().join('\n')}`);
}
const count = (text: string, part: string) => text.split(part).length - 1;
const frames = (rows: string[]) => rows.filter(row => /[╭┏]/.test(row)).length;
/** Longer than a held Enter waits before it repeats. Until then a card ignores it. */
const calm = 750;

describe.concurrent('one whole turn', () => {
  test.concurrent.each([[48, 24], [80, 24], [120, 40]] as [number, number][])('%d by %d', async (...size) => {
    const app = await openApp(<AgentTurn pace={0.15} />, {size});
    expect(frames(app.screen())).toBe(1);
    await app.press(keys.enter);

    await until(app, 'Approve');
    expect(frames(app.screen())).toBe(0); // the card has taken the prompt's place
    expect(app.screen().join('\n')).not.toContain('Working'); // it's waiting for you
    await app.press(calm, keys.enter);

    await until(app, 'High risk');
    expect(frames(app.screen())).toBe(0);
    expect(pointed(app)).toContain('❯ Deny');
    await app.press(calm, keys.enter); // starts on "no", and asks what to do instead
    await until(app, 'What should it do instead?');
    await app.press(calm, keys.enter);

    await until(app, 'The change is only on');
    await app.press(300);
    const text = app.text().replaceAll(/\s+/g, ' ');
    for (const once of ['The payment test fails about one time in five.', "I'll read the test first", 'Found it.', 'approved', 'denied', 'Fixed.']) {
      expect(count(text, once), once).toBe(1);
    }
    expect(count(text, 'test/charge.test.ts')).toBe(1);
    const order = ["I'll read", '✓ Read', '✗ Run', 'Found it.', '✓ Edit', '■ Run', 'Fixed.'].map(part => text.indexOf(part));
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    expect(order).not.toContain(-1);
    const rows = app.text().split('\n');
    expect(rows.findIndex(row => row.startsWith('■ Run')) - rows.findLastIndex(row => row.startsWith('✓ Run'))).toBe(1); // one group
    // Only the prompt has a frame. No card, spinner or status row was left in history.
    expect(frames(app.text().split('\n'))).toBe(1);
    expect(app.text()).not.toMatch(/[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏▍]|Thinking/);
    await app.stop();
  });

  test.concurrent('esc stops it, and the next message works', async () => {
    const app = await openApp(<AgentTurn pace={0.3} />);
    await app.press(keys.enter);
    await until(app, 'Read  test');
    await app.press(keys.esc);
    await until(app, 'stopped');
    await app.press('and now?', keys.enter);
    await until(app, 'everything you see here stays the same.');
    expect(count(app.text(), 'and now?')).toBe(1);
    await app.stop();
  });

  test.concurrent('a message written while it works goes out when it is done', async () => {
    // Slow enough to still be working when we look. Its first question takes the prompt's place, and the queue with it.
    const app = await openApp(<AgentTurn pace={0.5} />);
    await app.press(keys.enter, 100, 'also the refund path', keys.enter);
    expect(app.screen().join('\n')).toMatch(/□ also the refund path +queued/);
    await until(app, 'Approve');
    await app.press(calm, keys.esc);
    await until(app, 'everything you see here stays the same.');
    expect(app.text()).toContain('❯ also the refund path');
    await app.stop();
  });
});

test('"always allow edits" is remembered: the same turn again asks only about the command', async () => {
  const app = await openApp(<AgentTurn pace={0.02} />);
  await app.press(keys.enter);
  await until(app, 'Always allow edits in src/pay');
  await app.press(calm, keys.right, keys.right, keys.right, keys.enter);
  await until(app, 'High risk');
  await app.press(calm, keys.esc);
  await until(app, 'The change is only on');
  await app.press(200, keys.up, keys.enter);
  await until(app, 'High risk');
  expect(count(app.text(), 'Edit  src/pay/charge.ts')).toBe(2);
  await app.stop();
});

test('in a log nothing waits for someone who is not there', async () => {
  const {out, err, code} = await runAsLog(<AgentTurn />);
  expect(out + err).toBe('');
  expect(code).toBeUndefined();
});

describe('with a request from the command line', () => {
  test('in a log only the answer goes to stdout, and risky things stay undone', async () => {
    const {out, err, code} = await runAsLog(<AgentTurn request="Why does the test fail?" yes />, {ms: 5000});
    expect(out.split('\n').filter(Boolean).map(line => line.slice(0, 12))).toEqual(["I'll read th", 'Found it. Wh', 'Fixed. `char']);
    expect(err).toContain('[ok] Edit src/pay/charge.ts (+2 -2, approved)');
    expect(err).toMatch(/Run this command\? git push --force origin main\n\[ok\] Denied/);
    expect(err).not.toContain('[waiting]');
    expect(code).toBe(0);
  });

  test('without --yes it stops at the first question and says which option answers it', async () => {
    const {out, err, code} = await runAsLog(<AgentTurn request="Why does the test fail?" />, {ms: 5000});
    expect(out).toContain('Found it.');
    expect(out).not.toContain('Fixed.');
    expect(err).toContain('[waiting] Needs a decision. Run this in a terminal, or pass --yes.');
    expect(code).toBe(1);
  });

  test('in a terminal it is sent at once, and the app stays open', async () => {
    const app = await openApp(<AgentTurn request="Why does the test fail?" yes pace={0.05} />);
    await until(app, 'High risk'); // the edit wasn't asked about, this one always is
    expect(app.text()).toContain('❯ Why does the test fail?');
    await app.press(calm, keys.esc);
    await until(app, 'The change is only on');
    expect(app.ended()).toBe(false);
    await app.stop();
  });
});
