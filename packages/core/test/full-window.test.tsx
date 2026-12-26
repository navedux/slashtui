import {Box, Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useCapabilities} from '../src/app/capabilities.js';
import {WidthProvider} from '../src/app/width.js';
import {Scrollback, type Drawing} from '../src/history/scrollback.js';
import {useSelect} from '../src/input/select.js';
import {useKeys} from '../src/keys/hooks.js';
import {keys, open} from './app.js';

interface Message {
  id: string;
  rows: number;
}
let drawn = 0;
const draw = ({id, rows}: Message, {width}: {width: number}): Drawing => {
  drawn++;
  return {blocks: Array.from({length: rows}, (_, i) => ({key: String(i), node: <Text>{`${id}.${i + 1} of ${width}`}</Text>, end: i + 1})), settled: rows, done: true};
};
const messages = (count: number): Message[] => Array.from({length: count}, (_, i) => ({id: `m${i + 1}`, rows: 2}));

function Chat({start}: {start: number}) {
  const {rows} = useCapabilities();
  const [count, setCount] = useState(start);
  useKeys([{keys: ['n'], command: 'next'}], () => setCount(count + 1));
  return (
    <Box flexDirection="column" height={rows - 1}>
      <Scrollback entries={messages(count)} draw={draw} log={() => null}><Text>the plan</Text></Scrollback>
      <Text>the prompt</Text>
    </Box>
  );
}

describe('a conversation in an app that takes the whole window', () => {
  test('stays on screen, with its end in view, and ctrl+o shows all of it', async () => {
    let full = '';
    const app = await open(<Chat start={2} />, {fullScreen: true, size: [60, 10], pager: async text => void (full = text)});
    expect(app.rows()).toEqual(['m1.1 of 60', 'm1.2 of 60', 'm2.1 of 60', 'm2.2 of 60', 'the plan', 'the prompt']);
    await app.press('n', 'n', 'n');
    expect(app.rows()).toEqual(['m2.2 of 60', 'm3.1 of 60', 'm3.2 of 60', 'm4.1 of 60', 'm4.2 of 60', 'm5.1 of 60', 'm5.2 of 60', 'the plan', 'the prompt']);
    await app.press(keys.ctrl('o'), 60);
    expect(full.split('\n').filter(Boolean)).toHaveLength(10);
    await app.stop();
  });

  test('a long one costs as much as a window, not as much as all of it', async () => {
    const app = await open(<Chat start={2000} />, {fullScreen: true, size: [60, 10]});
    drawn = 0;
    await app.press('n');
    expect(app.rows().at(-3)).toBe('m2001.2 of 60');
    expect(drawn).toBeLessThan(100);
    await app.stop();
  });

  test('someone with a screen reader never gets a whole window, because it would be read again and again', async () => {
    const app = await open(<Chat start={2} />, {fullScreen: true, env: {SLASHTUI_SCREEN_READER: '1'}});
    expect(app.bytes()).not.toContain('\x1b[?1049h');
    await app.stop();
  });
});

test('a list in a low box takes the rows of the box, not of the window', async () => {
  const options = Array.from({length: 20}, (_, i) => ({value: String(i), label: `choice ${i}`}));
  function List() {
    const {rows} = useSelect({label: 'Which', options, visibleCount: 15});
    return <><Text>{useCapabilities().rows} rows</Text>{rows.map(({option}) => <Text key={option.value}>{option.label}</Text>)}</>;
  }
  const app = await open(<WidthProvider columns={40} rows={12}><List /></WidthProvider>, {size: [80, 40]});
  expect(app.rows()[0]).toBe('12 rows');
  expect(app.rows().filter(row => row.startsWith('choice')).length).toBeLessThanOrEqual(6);
  await app.stop();
});
