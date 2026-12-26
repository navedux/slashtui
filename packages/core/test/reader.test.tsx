import {Text} from 'ink';
import {useEffect, useState} from 'react';
import {afterEach, expect, test, vi} from 'vitest';
import {useLog} from '../src/app/log.js';
import {Scrollback, type Drawing} from '../src/history/scrollback.js';
import {useDecision} from '../src/input/decision.js';
import {useElapsed, useFrame} from '../src/motion/clock.js';
import {useTheme} from '../src/theme/provider.js';
import {open, runAsLog, wait} from './app.js';

const reader = {SLASHTUI_SCREEN_READER: '1'};

afterEach(() => {
  vi.unstubAllEnvs();
});

function Job() {
  const [done, setDone] = useState(false);
  const [startedAt] = useState(() => Date.now() - 1500);
  useEffect(() => {
    setTimeout(() => setDone(true), 1200);
  }, []);
  const [frame, elapsed] = [useFrame(), useElapsed(startedAt)];
  if (useLog(done ? '[ok] built' : '[info] building')) return null;
  return <Text>drawn {frame} {elapsed}</Text>;
}

test.each([
  ['our own setting', reader],
  ["Ink's setting, for people who have that one", {INK_SCREEN_READER: 'true'}],
])('every change is a line of its own, above whatever has the keys: %s', async (_name, env) => {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value); // Ink looks at the real ones
  const app = await open(<><Job /><Text>your turn</Text></>, {env});
  expect(app.rows()).toEqual(['[info] building', 'your turn']);
  const {length} = app.bytes();
  await wait(700);
  expect(app.bytes().length, 'nothing is written while nothing happens').toBe(length);
  await wait(500);
  expect(app.rows()).toEqual(['[info] building', '[ok] built', 'your turn']);
  await app.stop();
});

test('no frames and plain characters, whatever a part asks for', async () => {
  let theme: ReturnType<typeof useTheme> | undefined;
  function Look() {
    const active = useTheme();
    useEffect(() => {
      theme = active;
    });
    return <Text>{active.icons.success}</Text>;
  }
  const app = await open(<Look />, {env: reader});
  expect([theme!.reader, theme!.border, theme!.unicode]).toEqual([true, 'none', false]);
  // Lines between folders would be read out one by one, and "minus" doesn't say that something is open.
  // And an "x" also stands in a box that's ticked.
  const {guide, branch, lastBranch, open: opened, closed, error} = theme!.icons;
  expect([guide, branch, lastBranch, opened, closed, error]).toEqual([' ', ' ', ' ', 'open', 'closed', 'error:']);
  expect([theme!.frame('accent'), theme!.frame('danger', 'rounded'), theme!.frame('danger', 'bar')]).toEqual([{}, {}, {}]);
  await app.stop();
});

test('a long line breaks between words', async () => {
  function Long() {
    useLog('one two three four five six seven eight nine ten');
    return null;
  }
  const app = await open(<Long />, {env: reader, size: [40, 24]});
  expect(app.rows()).toEqual(['one two three four five six seven', 'eight nine ten']);
  await app.stop();
});

const entries = [{id: 'you', done: true}, {id: 'answer', done: true}, {id: 'open', done: false}];
const draw = (entry: {id: string; done: boolean}): Drawing => ({blocks: [{key: 'a', node: <Text>drawn</Text>, end: 1}], settled: entry.done ? 1 : 0, done: entry.done});
const log = ({id}: {id: string}) => ({to: id === 'you' ? 'reader' as const : 'stdout' as const, text: `text of ${id}`});

test('history is text there too, once each entry is finished', async () => {
  const app = await open(<Scrollback entries={entries} draw={draw} log={log} />, {env: reader});
  expect(app.rows()).toEqual(['text of you', 'text of answer']);
  await app.stop();
  // What someone typed is no news in a log.
  expect((await runAsLog(<Scrollback entries={entries} draw={draw} log={log} />)).out).toBe('text of answer\n');
});

function Ask({resolved, log: text}: {resolved?: 'yes'; log?: string}) {
  const {visible} = useDecision({
    id: 'q', resolved, log: text, unattended: 'no', onDecide: () => {},
    options: [{value: 'yes', label: 'Yes'}, {value: 'no', label: 'No', cancels: true}],
  });
  return visible ? <Text>the card</Text> : null;
}

test('a question is still a card there, so its log line only comes when nothing is drawn', async () => {
  const app = await open(<Ask log="Run this?" />, {env: reader});
  expect(app.rows()).toEqual(['the card']);
  await app.stop();
  const answered = await open(<Ask log="[ok] Allowed" resolved="yes" />, {env: reader});
  expect(answered.rows()).toEqual(['[ok] Allowed']);
  await answered.stop();
  expect((await runAsLog(<Ask log="Run this?" />)).err).toBe('Run this?\n');
});
