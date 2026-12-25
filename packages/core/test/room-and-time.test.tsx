import {Text} from 'ink';
import {useEffect, useState} from 'react';
import {afterEach, expect, test, vi} from 'vitest';
import {useLog} from '../src/app/log.js';
import type {LogLine} from '../src/app/session.js';
import {useWidth, WidthProvider} from '../src/app/width.js';
import {useElapsed, useFrame} from '../src/motion/clock.js';
import {open, runAsLog, wait} from './app.js';

afterEach(() => {
  vi.restoreAllMocks();
});

function Spinner({id}: {id: string}) {
  return <Text>{id} {useFrame()}</Text>;
}

test('everything that moves shares one timer, and it stops with the last of them', async () => {
  const started = vi.spyOn(globalThis, 'setInterval');
  const stopped = vi.spyOn(globalThis, 'clearInterval');
  let end: () => void = () => {};
  function App() {
    const [moving, setMoving] = useState(true);
    end = () => setMoving(false);
    return moving ? <><Spinner id="a" /><Spinner id="b" /></> : <Text>still</Text>;
  }
  const app = await open(<App />);
  await wait(200);
  const steps = () => started.mock.calls.filter(([, ms]) => ms === 80).length;
  expect(steps()).toBe(1);
  const [a, b] = (await (async () => { await app.settle(); return app.rows(); })()).map(row => row.slice(2));
  expect(a).toBe(b);
  expect(Number(a)).toBeGreaterThan(1);
  end();
  await wait(60);
  expect(app.rows()).toEqual(['still']);
  expect(stopped).toHaveBeenCalledWith(started.mock.results[started.mock.calls.findIndex(([, ms]) => ms === 80)]!.value);
  await app.stop();
});

test('reduced motion: the spinner stands still, time counts whole seconds', async () => {
  function Still() {
    const [startedAt] = useState(() => Date.now() - 1500);
    return <Text>{useFrame()} {useElapsed(startedAt)}</Text>;
  }
  for (const options of [{reducedMotion: true}, {env: {SLASHTUI_REDUCED_MOTION: '1'}}]) {
    const app = await open(<Still />, options);
    expect(app.rows()).toEqual(['0 1000']);
    await app.stop();
  }
});

function Room() {
  const {columns, full, name} = useWidth();
  return <Text>{columns} {full} {name}</Text>;
}

test.each([
  [61, '59 59 compact'],
  [62, '60 60 standard'],
  [102, '88 100 standard'],
  [103, '88 101 wide'],
])('a window of %i', async (columns, expected) => {
  const app = await open(<Room />, {size: [columns, 24]});
  expect(app.rows()).toEqual([expected]);
  await app.stop();
});

test('a pane tells its parts how much room they have', async () => {
  const app = await open(<WidthProvider columns={50}><Room /></WidthProvider>, {size: [120, 24]});
  expect(app.rows()).toEqual(['50 50 compact']);
  await app.stop();
});

function Job() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    setTimeout(() => setDone(true), 30);
  }, []);
  useLog(done ? '[ok] built' : '[info] building');
  useLog(done ? {to: 'stdout', text: 'the answer'} : undefined);
  return <Text>{done ? 'done' : 'working'}</Text>;
}

test('log lines: each new text once, on the right stream, and nothing on screen', async () => {
  const {out, err} = await runAsLog(<Job />);
  expect(err).toBe('[info] building\n[ok] built\n');
  expect(out).toBe('the answer\n');
  const app = await open(<Job />);
  await wait(60);
  expect(app.rows()).toEqual(['done']);
  await app.stop();
});

test('nothing in a log line can reach a terminal as a code, and tabs stay tabs', async () => {
  function Says({line}: {line: LogLine}) {
    useLog(line);
    return null;
  }
  const nasty = 'a\x1b[2J\x1b]0;title\x07\u202eb\n\tindented';
  const {out, err} = await runAsLog(<><Says line={{to: 'stderr', text: nasty}} /><Says line={{to: 'stdout', text: nasty}} /></>);
  expect([out, err]).toEqual(['ab\n\tindented\n', 'ab\n\tindented\n']);
});
