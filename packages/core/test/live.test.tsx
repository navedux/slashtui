import {Box, Text} from 'ink';
import {expect, test} from 'vitest';
import {startApp} from '../src/app/render-app.js';
import {Scrollback} from '../src/history/scrollback.js';
import {makeTerm} from '../src/testing/index.js';

const jobs = [{id: 'jobs', names: Array.from({length: 200}, (_, i) => `job-${i}-end`)}];
const Work = () => <Scrollback entries={jobs} log={() => null} draw={({names}) => ({blocks: names.map((name, i) => ({key: name, node: <Text>◌ {name}</Text>, end: i + 1})), settled: 0, done: false})} />;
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
