import {keys, openApp, type OpenApp} from '@slashtui/core/testing';
import {describe, expect, test} from 'vitest';
import {AgentTurn} from '../blocks/agent-turn.js';
import {StreamingTurn} from '../ui/streaming-turn.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {states} from '../states/around.js';
import {all, grid} from './grid.js';

process.setMaxListeners(0);

const env = {SLASHTUI_SCREEN_READER: '1'};
const wait = (ms: number) =>
  new Promise(done => {
    setTimeout(done, ms);
  });

// Three of the same in a row is a line someone drew. A screen reader says every one of them.
// Stars are no line: they stand for the letters of a password, one for each key.
grid('every state, for a screen reader', {size: [80, 40], ascii: true, env}, text => {
  expect(text.split('\n').filter(row => /([-=_+#|~])\1\1/.test(row) || /^\s*\|/.test(row))).toEqual([]);
});

test.concurrent('nothing repeats by itself', async () => {
  const busy = all.filter(({part}) => ['spinner', 'progress', 'thinking-indicator', 'token-status-bar', 'tool-call-tree', 'plan-list'].includes(part));
  expect(busy.length).toBeGreaterThan(8);
  await Promise.all(busy.map(async ({name, state}) => {
    const app = await openApp(state.app, {env});
    const {length} = app.bytes();
    await wait(1200);
    expect(app.bytes().slice(length), name).toBe('');
    await app.stop();
  }));
});

async function until(app: OpenApp, text: string) {
  for (let i = 0; i < 200; i++) {
    if (app.screen().join('\n').includes(text)) return;
    await app.press(50);
  }
  throw new Error(`"${text}" never came. On screen:\n${app.screen().join('\n')}`);
}

test.concurrent('a whole turn reads from top to bottom, and questions still take an answer', async () => {
  const app = await openApp(<AgentTurn pace={0.15} />, {env, size: [80, 40]});
  await app.press(keys.enter);
  await until(app, 'Approve');
  await app.press(750, keys.enter);
  await until(app, 'High risk');
  await app.press(750, keys.enter);
  await until(app, 'What should it do instead?');
  await app.press(750, keys.enter);
  await until(app, 'The change is only on');
  await app.press(300);
  const text = app.text();
  await app.stop();
  const flat = text.replaceAll(/\s+/g, ' ');
  const order = ['You: The payment test fails', "I'll read the test first", '[ok] Read test/charge.test.ts', '[error] Run', 'Found it.', '[ok] Edit', '[warn] Run', 'Fixed.'].map(part => flat.indexOf(part));
  expect(order).not.toContain(-1);
  expect(order).toEqual(order.toSorted((a, b) => a - b));
  for (const once of ['You: The payment', "I'll read the test first", '[ok] Read test/charge.test.ts', 'Found it.', 'Fixed.']) {
    expect(flat.split(once).length - 1, once).toBe(1);
  }
});

test('what someone can choose from is read when it has the keys, and only then', async () => {
  const {'two panes': panes} = states;
  const app = await openApp(panes!.app, {env, size: [80, 40]});
  const count = () => app.text().split('nightly-report').length - 1;
  expect(count()).toBe(1);
  await app.press(keys.tab, 100);
  expect(app.text()).not.toContain('nightly-report');
  expect(app.text().split('Region: Frankfurt').length - 1).toBe(1);
  await app.stop();
});

test('an answer comes without its Markdown marks', async () => {
  const content = '# Why\n\nIt **never** counts, see `charge()`.\n\n| Try | Time |\n|---|---:|\n| 1 | 5s |\n\n- [x] found\n- [ ] fixed\n';
  const app = await openApp(<StreamingTurn role="assistant" status="done" content={content} />, {env});
  expect(app.rows()).toEqual(['Why', 'It never counts, see charge().', 'Try  Time', '  1    5s', 'done: found', 'open: fixed']);
  await app.stop();
});

test('someone who stops an answer hears that it stopped', async () => {
  const app = await openApp(<StreamingTurn role="assistant" status="cancelled" content="I would start with" />, {env});
  expect(app.rows()).toEqual(['I would start with', 'Stopped']);
  await app.stop();
});

describe('reduced motion', () => {
  test('a message on its own grows at most four times a second', async () => {
    let grow: (count: number) => void = () => {};
    const {useEffect, useState} = await import('react');
    function Growing() {
      const [count, set] = useState(0);
      useEffect(() => {
        grow = set;
      }, []);
      return <StreamingTurn role="assistant" status="streaming" content={'word '.repeat(count)} />;
    }
    const app = await openApp(<Growing />, {reducedMotion: true});
    const before = app.bytes().length;
    for (let i = 1; i <= 40; i++) {
      grow(i);
      await wait(15);
    }
    expect(app.bytes().slice(before).split('\x1b[?2026h').length - 1).toBeLessThanOrEqual(5);
    await wait(300);
    expect(app.text().split('word').length - 1).toBe(40);
    await app.stop();
  });
});

test('the status row says which keys work, and no numbers', async () => {
  const app = await openApp(<TokenStatusBar model="atlas-2" costUsd={0.42} status="working" startedAt={Date.now()} hints={[{keys: 'esc', label: 'stop'}]} />, {env});
  expect(app.rows()).toEqual(['  esc stop']);
  await app.stop();
});
