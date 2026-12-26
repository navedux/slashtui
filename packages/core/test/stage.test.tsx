import {Box, Text} from 'ink';
import {useState, type ReactNode} from 'react';
import {describe, expect, test} from 'vitest';
import {useExit} from '../src/app/render-app.js';
import {Stage, type Step} from '../src/app/stage.js';
import {useToast, useToasts} from '../src/app/toasts.js';
import {Scrollback} from '../src/history/scrollback.js';
import {useDecision} from '../src/input/decision.js';
import {useTextEntry} from '../src/input/text-entry.js';
import {useHints, useKeys} from '../src/keys/hooks.js';
import {keys, open, wait} from './app.js';

type Say = (line: string) => void;
const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};

function Field({say}: {say?: Say}) {
  const entry = useTextEntry({label: 'Name', width: 30, onSubmit: text => say?.(`name:${text}`)});
  const hints = useHints();
  return <Text>{entry.answer === undefined ? `typing ${entry.rows.join('')}` : `sent ${entry.answer}`} ({hints.map(({label}) => label).join(', ')})</Text>;
}
function Ask({say}: {say: Say}) {
  const [answer, setAnswer] = useState<'yes' | 'no'>();
  const {visible} = useDecision({id: 'ask', options: [{value: 'yes', label: 'Yes', key: 'y'}, {value: 'no', label: 'No', cancels: true}], resolved: answer, onDecide: value => (say(value), setAnswer(value))});
  return visible ? <Text>outside: sure?</Text> : null;
}
function Leaves() {
  const exit = useExit();
  useKeys([{keys: ['x'], command: 'x'}], () => exit(3));
  return <Text>inside</Text>;
}
const play: Step[] = [100, 'atlas', ':enter', 200];

describe.concurrent('an app inside an app', () => {
  test('plays by itself, starts over, and answers nothing outside it', async () => {
    const {said, say} = listen();
    const app = await open(<><Stage play={play}><Field say={say} /></Stage><Ask say={say} /></>);
    const seen = new Set<string>();
    for (let i = 0; i < 120 && !(said.length === 2 && seen.size > 4); i++) {
      seen.add(app.rows()[0]!);
      await wait(50);
    }
    expect([...seen]).toEqual(expect.arrayContaining(['typing  (confirm)', 'typing atlas (confirm)', 'sent atlas ()']));
    expect(said).toEqual(['name:atlas', 'name:atlas']);
    expect(app.rows().at(-1)).toBe('outside: sure?');
    await app.stop();
  });

  test('takes no keys from the person until it is live, and then all of them', async () => {
    const {said, say} = listen();
    function Both() {
      const [live, setLive] = useState(false);
      useKeys([{keys: ['q'], command: 'q', description: 'quit'}, {keys: ['tab'], command: 'live', description: 'try it'}, {keys: ['ctrl+g'], command: 'back'}], command => (command === 'q' ? say('quit') : setLive(command === 'live')));
      return <Stage live={live}><Field say={say} /></Stage>;
    }
    const app = await open(<Both />);
    await app.press('q');
    expect([said, app.rows()[0]]).toEqual([['quit'], 'typing  (confirm)']);
    await app.press(keys.tab, 'quit the test');
    expect([said, app.rows()[0]]).toEqual([['quit'], 'typing quit the test (confirm)']);
    // What nobody inside uses goes to the app around it.
    await app.press(keys.ctrl('g'), 'q');
    expect(said).toEqual(['quit', 'quit']);
    expect(app.rows()[0]).toBe('typing  (confirm)');
    await app.stop();
  });

  test('has its own messages, and a conversation in it leaves nothing in the terminal', async () => {
    function Talks() {
      const show = useToast();
      useKeys([{keys: ['t'], command: 't'}], () => show({message: 'saved'}));
      const list = (toasts: readonly {message: string}[]): ReactNode => toasts.map(({message}) => <Text key={message}>toast {message}</Text>);
      return <Box flexDirection="column"><Scrollback entries={[{id: 'a'}]} draw={() => ({blocks: [{key: 'a', node: <Text>hello</Text>, end: 1}], settled: 1, done: true})} log={() => null} />{list(useToasts())}</Box>;
    }
    const Outside = () => <Text>{useToasts().length} outside</Text>;
    const app = await open(<><Outside /><Stage play={[':t', 60]}><Talks /></Stage></>);
    await app.press(200);
    expect(app.rows()).toEqual(['0 outside', 'hello', 'toast saved']);
    await app.press(5500);
    expect(app.text().split('hello')).toHaveLength(2);
    await app.stop();
  });

  test('leaving is part of the play when it plays by itself', async () => {
    const {said, say} = listen();
    const app = await open(<Stage play={[':x', 60]} onExit={() => say('left')}><Leaves /></Stage>);
    await app.press(400);
    expect([said, app.ended()]).toEqual([[], false]);
    await app.stop();
  });

  test('stands still for someone who wants that', async () => {
    const {said, say} = listen();
    const app = await open(<Stage play={play}><Field say={say} /></Stage>, {reducedMotion: true});
    await app.press(900);
    expect([said, app.rows()[0]]).toEqual([[], 'typing  (confirm)']);
    await app.stop();
  });
});

// On its own: a process has one exit code.
test('leaving it, and an Esc that nobody in it uses, are two different things and close nothing else', async () => {
  const {said, say} = listen();
  const app = await open(<Stage live onExit={code => say(`exit ${code}`)} onEscape={() => say('esc')}><Leaves /></Stage>);
  await app.press('x', keys.esc, 60);
  expect(said).toEqual(['exit 3', 'esc']);
  expect([app.ended(), process.exitCode]).toEqual([false, undefined]);
  await app.press(keys.ctrl('c'), 100);
  expect(app.ended()).toBe(true);
  process.exitCode = undefined;
});

test('once something in it has left, it takes no more keys', async () => {
  const {said, say} = listen();
  // Like a prompt: it asks to leave, and would go on listening.
  function Listens() {
    const exit = useExit();
    useKeys([{keys: ['x'], command: 'x'}, {keys: ['y'], command: 'y'}], key => (key === 'x' ? exit(3) : say('inside y')));
    return <Text>inside</Text>;
  }
  function Around() {
    useKeys([{keys: ['y'], command: 'y'}], () => say('outside y'));
    return <Stage live onExit={code => say(`exit ${code}`)}><Listens /></Stage>;
  }
  const app = await open(<Around />);
  await app.press('y', 'x', 'y', 60);
  expect(said).toEqual(['inside y', 'exit 3', 'outside y']);
  await app.stop();
});
