import {Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useDecision} from '../src/input/decision.js';
import {usePrompt} from '../src/input/prompt.js';
import {useHelp, type HelpOptions} from '../src/keys/help.js';
import {useHints, useKeys} from '../src/keys/hooks.js';
import {keys, open} from './app.js';

const show = ({keys: names, label}: {keys: string | readonly string[]; label: string}) => `${[names].flat().join('+')}=${label}`;

function Help(options: HelpOptions) {
  const {open: isOpen, rows, above, below} = useHelp(options);
  if (!isOpen) return null;
  return (
    <>
      <Text>help, {above} above, {below} below</Text>
      {rows.map((row, i) => <Text key={i}>{row.map(show).join(' | ')}</Text>)}
    </>
  );
}

function Hints() {
  return <Text>hints: {useHints().map(({label}) => label).join(', ')}</Text>;
}

function Prompt({say, busy}: {say(line: string): void; busy?: boolean}) {
  const prompt = usePrompt({width: 40, busy, onSubmit: ({text}) => say(`sent:${text}`), onInterrupt: () => say('stopped')});
  return prompt.hidden ? null : <Text>prompt: {prompt.rows.join('/')}</Text>;
}

const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};

describe.concurrent('help', () => {
  test('? shows every key that works right now, esc closes it', async () => {
    function App() {
      useKeys([
        {keys: ['r'], command: 'run', description: 'run again'},
        {keys: ['x', 'delete'], command: 'remove', help: 'remove, and its files too'},
        {keys: ['z'], command: 'undo', description: 'undo', when: () => false},
        {keys: ['g'], command: 'secret'},
      ], () => {});
      return <><Help /><Hints /></>;
    }
    const app = await open(<App />);
    expect(app.rows()).toEqual(['hints: run again, help']);
    await app.press('?');
    expect(app.rows()).toEqual(['help, 0 above, 0 below', 'r=run again', 'x=remove, and its files too', 'ctrl+c=leave', 'hints: close']);
    await app.press(keys.esc, 60);
    expect(app.rows()).toEqual(['hints: run again, help']);
    await app.press('??');
    expect(app.rows()).toEqual(['hints: run again, help']);
    await app.stop();
  });

  test('in a prompt it is a key only while nothing is written', async () => {
    const {said, say} = listen();
    const app = await open(<><Help /><Prompt say={say} /><Hints /></>);
    expect(app.rows().at(-1)).toContain('help');
    await app.press('why?');
    expect(app.rows()).toEqual(['prompt: why?', 'hints: send']);
    await app.press(keys.ctrl('u'), '?');
    expect(app.rows()[0]).toMatch(/^help/);
    expect(app.text()).toContain('ctrl+w=delete a word');
    expect(app.text()).toContain('ctrl+j=new line');
    // It has the keys now: nothing reaches the prompt.
    await app.press('abc', keys.enter, keys.esc, 60, keys.enter);
    expect(app.rows()[0]).toBe('prompt:');
    expect(said).toEqual([]);
    await app.stop();
  });

  test('ctrl+c closes it, and not the app', async () => {
    const app = await open(<><Help /><Text>app</Text></>);
    await app.press('?', keys.ctrl('c'), 60);
    expect(app.rows()).toEqual(['app']);
    expect(app.ended()).toBe(false);
    await app.stop();
  });

  test('what doesn\'t fit scrolls, and it reads down before across', async () => {
    function App() {
      useKeys('abcdefg'.split('').map(key => ({keys: [key], command: key, description: `does ${key}`})), () => {});
      return <><Help across={2} height={3} /><Hints /></>;
    }
    const app = await open(<App />);
    await app.press('?');
    expect(app.rows()).toEqual(['help, 0 above, 1 below', 'a=does a | e=does e', 'b=does b | f=does f', 'c=does c | g=does g', 'hints: scroll, close']);
    await app.press(keys.down, keys.down, keys.down);
    expect(app.rows()).toEqual(['help, 1 above, 0 below', 'b=does b | f=does f', 'c=does c | g=does g', 'd=does d | ctrl+c=leave', 'hints: scroll, close']);
    await app.stop();
  });

  test('a card under it doesn\'t take the esc that was meant for help', async () => {
    const {said, say} = listen();
    function Card() {
      const [answer, setAnswer] = useState<string>();
      const card = useDecision({
        id: 'one',
        options: [{value: 'yes', label: 'Yes'}, {value: 'no', label: 'No', cancels: true}],
        onDecide(value) {
          say(value);
          setAnswer(value);
        },
      });
      return answer || !card.visible ? null : <Text>card {card.active ? 'has the keys' : 'waits'}</Text>;
    }
    const app = await open(<><Card /><Help /><Prompt say={say} /></>);
    await app.press(400, '?');
    expect(app.text()).toContain('enter=confirm');
    await app.press(400, keys.esc, 100, keys.esc, 60);
    expect(app.rows()).toEqual(['card has the keys']);
    expect(said).toEqual([]);
    await app.press(400, keys.esc, 60);
    expect(said).toEqual(['no']);
    await app.stop();
  });
});
