import {defineTheme, textWidth} from '@slashtui/core';
import {openApp, runAsLog} from '@slashtui/core/testing';
import {useEffect, useState} from 'react';
import {expect, test} from 'vitest';
import {Badge} from '../ui/badge.js';
import {Box} from '../ui/box.js';
import {Divider} from '../ui/divider.js';
import {Progress} from '../ui/progress.js';
import {Stack} from '../ui/stack.js';
import {Text} from '../ui/text.js';

test('a row becomes a column where there is no room, and wraps when it may', async () => {
  const three = ['one', 'two', 'three'].map(word => <Text key={word}>{word}</Text>);
  const wide = await openApp(<Stack direction="row" gap={3}>{three}</Stack>);
  expect(wide.rows()).toEqual(['one   two   three']);
  await wide.stop();
  const narrow = await openApp(<Stack direction="row" gap={3}>{three}</Stack>, {size: [50, 10], density: 'compact'});
  expect(narrow.rows()).toEqual(['one', 'two', 'three']);
  await narrow.stop();
  const wraps = await openApp(<Stack direction="row" gap={3} wrap>{Array.from({length: 12}, (_, i) => <Text key={i}>word {i}</Text>)}</Stack>, {size: [50, 10]});
  expect(wraps.rows()).toHaveLength(3);
  await wraps.stop();
});

test('a divider is as wide as its parent, with its words where all words start', async () => {
  const app = await openApp(
    <Box flexDirection="column">
      <Divider />
      <Divider label="Today" />
      <Box border="rounded" width={40}><Divider label="A label that is much longer than the place it has to stand in" char="=" /></Box>
    </Box>,
  );
  const rows = app.rows();
  expect(rows.slice(0, 2)).toEqual(['─'.repeat(78), `─ Today ${'─'.repeat(70)}`]);
  expect(rows[3]).toBe('│ = A label that is much longer th… == │');
  expect(textWidth(rows[3]!)).toBe(40);
  await app.stop();
});

test('a badge has a square where there is no colour, and brackets where there is no square', async () => {
  const badges = <Box gap={2}><Badge>beta</Badge><Badge variant="outline">new</Badge><Badge variant="solid" tone="success">ok</Badge></Box>;
  const app = await openApp(badges, {env: {COLORTERM: 'truecolor'}});
  expect(app.rows()).toEqual(['beta  ■ new   ok ']);
  expect(app.bytes()).toMatch(/\x1b\[7m(?:\x1b\[[\d;]*m)* ok /);
  await app.stop();
  const plain = await openApp(badges, {color: 'none'});
  expect(plain.rows()).toEqual(['■ beta  ■ new  ■ ok']);
  await plain.stop();
  const ascii = await openApp(badges, {color: 'none', ascii: true});
  expect(ascii.rows()).toEqual(['[beta]  [new]  [ok]']);
  await ascii.stop();
});

test('progress fits its row, with the numbers in one column', async () => {
  const app = await openApp(
    <Box flexDirection="column">
      <Progress label="Uploading" value={0} />
      <Progress label="Uploading" value={7} max={20} />
      <Progress label="Uploading" value={300} />
      <Progress value={50} width={30} showPercent={false} />
    </Box>,
  );
  const [none, some, all, small] = app.rows();
  expect(none).toMatch(/^ {2}Uploading {2}╱{57} {4}0%$/);
  expect(some).toMatch(/^ {2}Uploading {2}█{20}╱{37} {3}35%$/);
  expect(all).toMatch(/^ {2}Uploading {2}█{57} {2}100%$/);
  expect(small).toMatch(/^ {2}█{15}╱{15}$/);
  await app.stop();
});

test('without a known end something moves, or it says so in a word', async () => {
  const app = await openApp(<Progress label="Installing" indeterminate />);
  const first = app.rows()[0];
  await app.press(200);
  expect(app.rows()[0]).not.toBe(first);
  await app.stop();
  const still = await openApp(<Progress label="Installing" indeterminate />, {reducedMotion: true});
  expect(still.rows()).toEqual(['  Installing  working']);
  await still.stop();
});

test('a log gets every quarter once', async () => {
  const Upload = () => {
    const [value, set] = useState(0);
    useEffect(() => {
      const timer = setInterval(() => set(now => Math.min(100, now + 7)), 5);
      return () => clearInterval(timer);
    }, []);
    return <Progress label="Uploading" value={value} />;
  };
  const {out, err} = await runAsLog(<Upload />);
  expect(out).toBe('');
  expect(err.trim().split('\n')).toEqual(['[info] Uploading 0%', '[info] Uploading 25%', '[info] Uploading 50%', '[info] Uploading 75%', '[ok] Uploading 100%']);
});

test('a theme can use the 16 standard colours everywhere, and two styles at once', () => {
  const theme = defineTheme({name: 'mine', dark: {success: [10, 10, 'greenBright', 'plain'], accent: ['bold inverse', 'bold inverse', 'bold inverse', 'bold inverse']}});
  expect(theme.dark.success[0]).toBe(10);
  expect(() => defineTheme({name: 'mine', dark: {success: [300, 10, 'green', 'plain']}})).toThrow('success: 300 is not one of the 256 colours');
});
