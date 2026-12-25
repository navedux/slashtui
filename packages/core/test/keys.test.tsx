import {Text, type Key} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {FocusScope, useFocusable, useHints, useKeys, type KeyBinding} from '../src/keys/hooks.js';
import {readPresses} from '../src/keys/press.js';
import {keys, open} from './app.js';

const none = {} as Key;
const names = (input: string, key: Partial<Key> = {}) =>
  readPresses(input, {...none, ...key}).map(({name, text, pasted}) => (pasted ? `paste(${text})` : name || `text(${text})`));

describe('what a key press is called', () => {
  test.each([
    ['\r', {return: true}, ['enter']],
    ['\r', {return: true, meta: true}, ['alt+enter']],
    ['\r', {return: true, shift: true}, ['shift+enter']],
    ['\n', {}, ['ctrl+j']],
    ['', {tab: true, shift: true}, ['shift+tab']],
    ['', {leftArrow: true, ctrl: true}, ['ctrl+left']],
    ['', {escape: true, meta: true}, ['esc']],
    ['c', {ctrl: true}, ['ctrl+c']],
    ['b', {meta: true}, ['alt+b']],
    [' ', {}, ['space']],
    ['G', {shift: true}, ['G']],
    ['é', {}, ['é']],
  ])('%j %j', (input, key, expected) => {
    expect(names(input, key)).toEqual(expected);
  });

  test.each([
    ['yes\r', ['text(yes)', 'enter']],
    ['\r\r', ['enter', 'enter']],
    ['sr\t', ['text(sr)', 'tab']],
    ['ab\x15cd', ['text(ab)', 'ctrl+u', 'text(cd)']],
    ['one\rtwo\r', ['paste(one\rtwo\r)']],
    ['if x:\n\tgo', ['paste(if x:\n\tgo)']],
  ])('one piece of input: %j', (input, expected) => {
    expect(names(input)).toEqual(expected);
  });
});

const moves: KeyBinding[] = [
  {keys: ['up', 'k'], command: 'up', description: 'choose'},
  {keys: ['down', 'j'], command: 'down', description: 'choose'},
  {keys: ['enter'], command: 'pick', description: 'pick'},
];

function List({name, log, autoFocus}: {name: string; log(line: string): void; autoFocus?: boolean}) {
  const focus = useFocusable({autoFocus});
  useKeys(moves, command => log(`${name}:${command}`), {focus});
  return <Text>{focus.focused ? '❯' : ' '} {name}</Text>;
}

function Hints() {
  const hints = useHints();
  return <Text>hints: {hints.map(({keys: shown, label}) => `${String(shown)} ${label}`).join(' | ')}</Text>;
}

test('the first list has the focus, tab moves it, and only it gets keys', async () => {
  const said: string[] = [];
  const log = (line: string) => said.push(line);
  const app = await open(
    <>
      <List name="one" log={log} />
      <List name="two" log={log} />
      <Hints />
    </>,
  );
  expect(app.rows()).toEqual(['❯ one', '  two', 'hints: up,down choose | enter pick']);
  await app.press('j', keys.tab, 'jjk', keys.enter, keys.shiftTab, keys.enter);
  expect(said).toEqual(['one:down', 'two:down', 'two:down', 'two:up', 'two:pick', 'one:pick']);
  await app.stop();
});

test('hints say which keys work wherever the focus is', async () => {
  const App = () => {
    useKeys([{keys: ['ctrl+o'], command: 'open', description: 'open'}], () => {});
    const focus = useFocusable();
    useKeys([{keys: ['enter'], command: 'pick', description: 'pick'}], () => {}, {focus});
    return <Text>{useHints().map(({label, everywhere}) => `${label}${everywhere ? ' everywhere' : ''}`).join(', ')}</Text>;
  };
  const app = await open(<App />);
  expect(app.rows()).toEqual(['pick, open everywhere']);
  await app.stop();
});

test('a modal scope keeps the keys, closes with esc, and gives the focus back', async () => {
  const said: string[] = [];
  const log = (line: string) => said.push(line);
  function App() {
    const [opened, setOpened] = useState(false);
    useKeys([{keys: ['o'], command: 'open', description: 'open'}], () => setOpened(true));
    return (
      <>
        <List name="under" log={log} />
        <List name="chosen" log={log} autoFocus />
        {opened && (
          <FocusScope modal onEscape={() => setOpened(false)}>
            <List name="menu" log={log} />
          </FocusScope>
        )}
        <Hints />
      </>
    );
  }
  const app = await open(<App />);
  await app.press('j', 'o', 'j', 'o', keys.tab);
  expect(app.rows()).toContain('❯ menu');
  expect(app.rows().at(-1)).toBe('hints: up,down choose | enter pick');
  await app.press(keys.esc, 50, 'j');
  expect(said).toEqual(['chosen:down', 'menu:down', 'chosen:down']);
  expect(app.rows().at(-1)).toBe('hints: up,down choose | enter pick | o open');
  await app.stop();
});

test('ctrl+c leaves, also from inside a modal scope', async () => {
  const before = process.exitCode;
  const app = await open(
    <FocusScope modal>
      <List name="menu" log={() => {}} />
    </FocusScope>,
  );
  await app.press(keys.ctrl('c'), 50);
  expect(app.ended()).toBe(true);
  expect(process.exitCode).toBe(130);
  process.exitCode = before;
});
