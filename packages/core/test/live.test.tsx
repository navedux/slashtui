import {Box, Text} from 'ink';
import {useEffect, useState, type ReactNode} from 'react';
import {expect, test} from 'vitest';
import {startApp} from '../src/app/render-app.js';
import {Scrollback} from '../src/history/scrollback.js';
import {makeTerm} from '../src/testing/index.js';

const jobs = [{id: 'jobs', names: Array.from({length: 200}, (_, i) => `job-${i}-end`)}];
const Work = ({entries = jobs, children}: {entries?: typeof jobs; children?: ReactNode}) => (
  <Scrollback entries={entries} log={() => null} draw={({names}) => ({blocks: names.map((name, i) => ({key: name, node: <Text>◌ {name}</Text>, end: i + 1})), settled: 0, done: false})}>{children}</Scrollback>
);
const rows = (name: string, count: number) => <Box flexDirection="column" flexShrink={0}>{Array.from({length: count}, (_, i) => <Text key={i}>{name}-{i}-end</Text>)}</Box>;

// What has to stay on screen: the prompt or the card, whole, and the status row. Streaming rows give way, oldest first.
test.each([[24, 3, false], [24, 9, false], [16, 3, true], [16, 9, true], [12, 9, false], [48, 9, true]])('%i rows, a prompt of %i, nested %s', async (height, prompt, nested) => {
  const term = makeTerm(80, height);
  const inside = <><Work />{rows('prompt', prompt)}{rows('status', 1)}</>;
  const app = startApp(nested ? <Box flexDirection="column" flexShrink={1}><Box flexDirection="column" flexShrink={1}>{inside}</Box></Box> : inside, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
  await term.settle(80);
  const screen = term.screen().filter(Boolean);
  expect(screen.length).toBeLessThanOrEqual(height - 1);
  expect(screen.slice(-prompt - 1)).toEqual([...Array.from({length: prompt}, (_, i) => `prompt-${i}-end`), 'status-0-end']);
  const shown = height - 1 - prompt - 1;
  expect(screen.slice(0, -prompt - 1)).toEqual(Array.from({length: shown}, (_, i) => `◌ job-${200 - shown + i}-end`));
  app.unmount(); await app.waitUntilExit();
});

test('a box around the prompt keeps its height too, although nobody said it has to', async () => {
  const term = makeTerm(80, 24);
  function Later() {
    const [entries, start] = useState<typeof jobs>([]);
    useEffect(() => {
      setTimeout(() => start(jobs), 20);
    }, []);
    return <Work entries={entries} />;
  }
  const app = startApp(
    <Box flexDirection="column">
      <Text>title</Text>
      <Box flexDirection="column"><Box flexDirection="column"><Later /></Box><Text>note</Text></Box>
      <Box flexDirection="column">{rows('prompt', 5)}</Box>
      <Text>status</Text>
    </Box>,
    {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}},
  );
  await term.settle(); // the jobs come later, and on a busy computer much later
  const screen = term.screen().filter(Boolean);
  expect(screen).toHaveLength(23);
  expect(screen[0]).toBe('title');
  expect(screen.slice(-8)).toEqual(['◌ job-199-end', 'note', ...Array.from({length: 5}, (_, i) => `prompt-${i}-end`), 'status']);
  app.unmount(); await app.waitUntilExit();
});

// A card can take the whole window. Then everything above it goes, also when that is exactly as much as there was.
test.each(Array.from({length: 24}, (_, i) => i + 1))('a card of %i rows in a window of 16: rows go first, then what stands under them', async card => {
  const term = makeTerm(80, 16);
  const app = startApp(<><Work>{rows('plan', 3)}</Work>{rows('card', card)}</>, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
  await term.settle(60);
  const screen = term.screen().filter(Boolean);
  const all = [...jobs[0]!.names.map(name => `◌ ${name}`), ...['plan', 'card'].flatMap(name => Array.from({length: name === 'plan' ? 3 : card}, (_, i) => `${name}-${i}-end`))];
  expect(screen).toEqual(all.slice(-15));
  app.unmount(); await app.waitUntilExit();
});
