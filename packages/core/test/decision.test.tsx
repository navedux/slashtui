import {setTimeout as wait} from 'node:timers/promises';
import {Box, Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useDecision, type DecisionInput, type DecisionOption} from '../src/input/decision.js';
import {usePrompt, type PromptMessage} from '../src/input/prompt.js';
import {useViewport} from '../src/input/viewport.js';
import {FocusScope, useHints, useKeys} from '../src/keys/hooks.js';
import {keys, open, runAsLog} from './app.js';

type Answer = 'yes' | 'always' | 'no';
const choices: DecisionOption<Answer>[] = [
  {value: 'yes', label: 'Yes'},
  {value: 'always', label: 'Always', lasting: true},
  {value: 'no', label: 'No', cancels: true, asksWhy: true},
];

function Card({name = 'card', say, lines = 0, height = 3, onDecide, ...rest}: Partial<DecisionInput<Answer>> & {name?: string; say(line: string): void; lines?: number; height?: number}) {
  const view = useViewport({length: lines, height, id: name});
  const decision = useDecision({
    id: name,
    options: choices,
    view: lines ? view : undefined,
    readAll: lines > 0,
    onDecide(value, why) {
      say(`${name}:${value}${why ? ` (${why})` : ''}`);
      onDecide?.(value, why);
    },
    ...rest,
  });
  if (!decision.visible) return null;
  return (
    <Box flexDirection="column">
      <Text>
        {name} {decision.active ? 'has the keys' : 'waits'}, 1 of {decision.waiting}
      </Text>
      {Array.from({length: lines}, (_, i) => <Text key={i}>line {i}</Text>).slice(view.from, view.to)}
      <Text>{decision.options.map(({option, focused, blocked}) => `${focused ? '❯' : ' '}${option.label}${blocked ? ' (off)' : ''}`).join(' ')}</Text>
      {decision.why && <Text>why: {decision.why.text}</Text>}
    </Box>
  );
}

function Prompt({say, busy = false}: {say(line: string): void; busy?: boolean}) {
  const prompt = usePrompt({width: 40, busy, onSubmit: ({text}: PromptMessage) => say(`sent:${text}`), onInterrupt: () => say('stopped')});
  return prompt.hidden ? null : <Text>prompt: {prompt.rows.join('/')}</Text>;
}

/** Cards that go away when they're answered, like in a real app. */
function Agent({say, cards = ['card'], busy, more}: {say(line: string): void; cards?: string[]; busy?: boolean; more?: Partial<DecisionInput<Answer>> & {lines?: number}}) {
  const [left, setLeft] = useState(cards);
  const hints = useHints();
  return (
    <>
      {left.map(name => (
        <Card key={name} name={name} say={say} {...more} onDecide={() => setLeft(all => all.filter(other => other !== name))} />
      ))}
      <Prompt say={say} busy={busy} />
      <Text>{hints.map(({label}) => label).join(', ')}</Text>
    </>
  );
}

const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};

describe.concurrent('a question on its own', () => {
  test('can start on another answer, but never on a yes with a high risk', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} start="no" />);
    expect(app.text()).toContain('❯No');
    await app.stop();
    const risky = await open(<Card say={say} start="yes" risk="high" />);
    expect(risky.text()).toContain('❯No');
    expect(said).toEqual([]);
    await risky.stop();
  });

  test('starts on yes, the arrows move it, and it takes Enter', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} />);
    expect(app.rows()).toEqual(['card has the keys, 1 of 1', '❯Yes  Always  No']);
    await app.press(300, keys.right, keys.right, keys.right);
    expect(app.rows()[1]).toBe(' Yes  Always ❯No');
    await app.press(keys.left, keys.left, keys.enter);
    expect(said).toEqual(['card:yes']);
    await app.stop();
  });

  test('two keys in one go: the second sees what the first did', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} />);
    await app.press(300, keys.right + keys.enter);
    expect(said).toEqual(['card:always']);
    await app.stop();
  });

  test('esc says no at once', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} />);
    await app.press(300, keys.esc, 50);
    expect(said).toEqual(['card:no']);
    await app.stop();
  });

  test('high risk starts on no and offers nothing lasting', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} risk="high" />);
    expect(app.rows()[1]).toBe(' Yes ❯No');
    await app.press(300, keys.left, keys.enter);
    expect(said).toEqual(['card:yes']);
    await app.stop();
  });

  test('a held or early Enter never answers', async () => {
    let wasStill = false;
    while (!wasStill) {
      const {said, say} = listen();
      let ask = () => {};
      function Later() {
        const [isAsked, setIsAsked] = useState(false);
        ask = () => setIsAsked(true);
        return isAsked ? <Card say={say} /> : <Text>working</Text>;
      }
      const app = await open(<Later />);
      // The first Enter comes right after the question, and the key repeats without waiting for the screen.
      wasStill = true;
      let last = performance.now();
      ask();
      for (let i = 0; i < 8; i++) {
        await wait(50);
        // When the computer stalls, nobody pressed anything for that long, and an Enter may answer. So start again.
        if (performance.now() - last > 200) wasStill = false;
        last = performance.now();
        void app.type(keys.enter);
      }
      await app.settle();
      if (wasStill) {
        expect(app.text()).toContain('card has the keys');
        expect(said).toEqual([]);
        await app.press(320, keys.enter);
        expect(said).toEqual(['card:yes']);
      }
      await app.stop();
    }
  });

  test('a new question in the same card starts over', async () => {
    const {said, say} = listen();
    let swap: (name: string) => void = () => {};
    function Swapped() {
      const [name, setName] = useState('first');
      swap = setName;
      return <Card name={name} say={say} risk={name === 'first' ? 'low' : 'high'} />;
    }
    const app = await open(<Swapped />);
    await app.press(300, keys.right);
    swap('second');
    await app.press(60, keys.enter); // meant for the first one
    expect(said).toEqual([]);
    expect(app.rows()[1]).toBe(' Yes ❯No');
    await app.stop();
  });

  test('a risk that goes up, or a choice that covers more, is a new question too', async () => {
    const {said, say} = listen();
    let change: (more: Partial<DecisionInput<Answer>>) => void = () => {};
    function Changing() {
      const [more, set] = useState<Partial<DecisionInput<Answer>>>({});
      change = set;
      return <Card say={say} {...more} />;
    }
    const app = await open(<Changing />);
    await app.press(400, keys.left);
    change({risk: 'high'});
    await app.press(60);
    expect(app.rows()[1]).toBe(' Yes ❯No');
    change({options: [{value: 'yes', label: 'Yes to all'}, choices[2]!]});
    await app.press(60, keys.enter, 40);
    expect(said).toEqual([]);
    await app.stop();
  });

  test('an app that asks the same thing again gets asked again', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} />);
    await app.press(300, keys.enter);
    expect(app.rows()).toEqual([]);
    await app.press(400, 320, keys.enter);
    expect(said).toEqual(['card:yes', 'card:yes']);
    await app.stop();
  });
});

describe.concurrent('letters', () => {
  const confirm: DecisionOption<Answer>[] = [
    {value: 'yes', label: 'Yes', key: 'y'},
    {value: 'no', label: 'No', key: 'n', cancels: true},
  ];
  test('answer where nobody can type', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} options={confirm} />);
    await app.press(300, 'n');
    expect(said).toEqual(['card:no']);
    await app.stop();
  });
  test('only move the pointer when it is dangerous', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} options={confirm} risk="high" />);
    await app.press(300, 'y');
    expect(said).toEqual([]);
    expect(app.rows()[1]).toBe('❯Yes  No');
    await app.press(keys.enter);
    expect(said).toEqual(['card:yes']);
    await app.stop();
  });
  test('never answer above a prompt', async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} more={{options: confirm}} />);
    await app.press(600, 'y');
    expect(said).toEqual([]);
    expect(app.rows()).toContain('prompt: y');
    await app.stop();
  });
});

describe.concurrent('above a prompt', () => {
  test('it takes the place of an empty prompt', async () => {
    const {say} = listen();
    const app = await open(<Agent say={say} />);
    expect(app.rows()).toEqual(['card has the keys, 1 of 1', '❯Yes  Always  No', 'choose, confirm, no']);
    await app.stop();
  });

  test.each(['why', 'yes, but'])('typing %j slowly goes to the prompt, and answers nothing', async words => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} />);
    await app.press(350);
    for (const letter of words) await app.press(letter, 350);
    expect(said).toEqual([]);
    expect(app.rows()[0]).toBe('card waits, 1 of 1');
    expect(app.rows()).toContain(`prompt: ${words}`);
    await app.press(keys.enter);
    expect(said).toEqual([`sent:${words}`]);
    await app.stop();
  });

  test('"yes" and Enter in one go is a message, not an answer', async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} />);
    await app.press(350, 'yes\r');
    expect(said).toEqual(['sent:yes']);
    await app.stop();
  });

  test('a paste is never an answer either', async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} />);
    await app.press(350, keys.paste('y\r\n'));
    expect(said).toEqual([]);
    expect(app.rows()).toContain('prompt: y/');
    await app.stop();
  });

  test('it waits while someone types, and Tab goes to it. The draft is still there after', async () => {
    const {said, say} = listen();
    let add: () => void = () => {};
    function Later() {
      const [cards, setCards] = useState(false);
      add = () => setCards(true);
      return (
        <>
          {cards && <Card say={say} onDecide={() => setCards(false)} />}
          <Prompt say={say} />
        </>
      );
    }
    const app = await open(<Later />);
    await app.press('half a th');
    add();
    await app.press(700);
    expect(app.rows()).toEqual(['card waits, 1 of 1', '❯Yes  Always  No', 'prompt: half a th']);
    await app.press(keys.tab);
    expect(app.rows()).toEqual(['card has the keys, 1 of 1', '❯Yes  Always  No']);
    await app.press(320, keys.enter);
    expect(said).toEqual(['card:yes']);
    expect(app.rows()).toEqual(['prompt: half a th']);
    await app.stop();
  });

  test('Enter pressed just before it appears sends the message and answers nothing', async () => {
    const {said, say} = listen();
    let add: () => void = () => {};
    function Later() {
      const [asks, setAsks] = useState(false);
      add = () => setAsks(true);
      return (
        <>
          {asks && <Card say={say} />}
          <Prompt say={say} />
        </>
      );
    }
    const app = await open(<Later />);
    await app.press('go', keys.enter);
    add();
    await app.press(keys.enter, keys.enter);
    expect(said).toEqual(['sent:go']);
    expect(app.rows()[0]).toBe('card waits, 1 of 1');
    await app.press(600);
    expect(app.rows()[0]).toBe('card has the keys, 1 of 1');
    await app.stop();
  });

  test('ctrl+c says no and stops the agent', async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} busy />);
    await app.press(keys.ctrl('c'));
    expect(said).toEqual(['stopped', 'card:no']);
    expect(app.ended()).toBe(false);
    await app.stop();
  });

  test('several come one at a time, and the prompt does not show up in between', async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} cards={['a', 'b', 'c']} />);
    expect(app.rows()[0]).toBe('a has the keys, 1 of 3');
    await app.press(300, keys.enter);
    expect(app.rows().slice(0, 1)).toEqual(['b has the keys, 1 of 2']);
    expect(app.rows().join()).not.toContain('prompt');
    await app.press(keys.enter); // too soon
    expect(said).toEqual(['a:yes']);
    await app.press(320, keys.esc, 350, keys.enter);
    expect(said).toEqual(['a:yes', 'b:no', 'c:yes']);
    expect(app.rows()[0]).toBe('prompt:');
    await app.stop();
  });
});

describe.concurrent('no, with a reason', () => {
  const reject = async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} />);
    await app.press(350, keys.right, keys.right, keys.enter);
    return {app, said};
  };
  test('what they type goes with the no', async () => {
    const {app, said} = await reject();
    expect(app.rows()).toContain('why:');
    await app.press('use a loop', keys.enter);
    expect(said).toEqual(['card:no (use a loop)']);
    await app.stop();
  });
  test('the hints say what each key does to that line', async () => {
    const {app} = await reject();
    expect(app.rows().at(-1)).toBe('no');
    await app.press('use a loop');
    expect(app.rows().at(-1)).toBe('no and send, back');
    await app.stop();
  });
  test('Enter on an empty line skips it, but not when it is still the same Enter', async () => {
    const {app, said} = await reject();
    await app.press(keys.enter);
    expect(said).toEqual([]);
    await app.press(320, keys.enter);
    expect(said).toEqual(['card:no']);
    await app.stop();
  });
  test('esc says no, but keeps what was written', async () => {
    const {app, said} = await reject();
    await app.press('use a', 320, keys.esc, 50);
    expect(said).toEqual([]);
    await app.press(320, keys.enter);
    expect(app.rows()).toContain('why: use a');
    await app.press(320, keys.backspace.repeat(5), 320, keys.esc, 50);
    expect(said).toEqual(['card:no']);
    await app.stop();
  });
});

describe.concurrent('a long command', () => {
  test('yes is off until the last line was on screen', async () => {
    const {said, say} = listen();
    const app = await open(<Card say={say} lines={5} />);
    expect(app.rows().slice(1)).toEqual(['line 0', 'line 1', 'line 2', '❯Yes (off)  Always (off)  No']);
    await app.press(300, keys.enter, keys.right, keys.enter);
    expect(said).toEqual([]);
    await app.press(keys.down, keys.down, keys.left, keys.enter);
    expect(app.rows()).toEqual([]);
    expect(said).toEqual(['card:yes']);
    await app.stop();
  });

  test('lines that would fit while it waits in one row were not read yet', async () => {
    const {said, say} = listen();
    let setHeight: (height: number) => void = () => {};
    function Shrinking() {
      const [height, set] = useState(0);
      setHeight = set;
      return <>{height > 0 && <Card say={say} lines={5} height={height} />}<Prompt say={say} /></>;
    }
    const app = await open(<Shrinking />);
    await app.press('x');
    setHeight(9);
    await app.press(60);
    expect(app.rows()[0]).toBe('card waits, 1 of 1');
    setHeight(3);
    await app.press(keys.backspace, 900);
    expect(app.rows()[0]).toBe('card has the keys, 1 of 1');
    await app.press(keys.enter, 40);
    expect(said).toEqual([]);
    await app.press(keys.down, keys.down, keys.enter, 40);
    expect(said).toEqual(['card:yes']);
    await app.stop();
  });

  test('stacked choices: scroll first, then move', async () => {
    const {say} = listen();
    const app = await open(<Card say={say} lines={4} stacked />);
    await app.press(300, keys.down);
    expect(app.rows().slice(1)).toEqual(['line 1', 'line 2', 'line 3', '❯Yes  Always  No']);
    await app.press(keys.down);
    expect(app.rows().at(-1)).toBe(' Yes ❯Always  No');
    await app.press(keys.up);
    expect(app.rows()[1]).toBe('line 0');
    await app.stop();
  });
});

// One after the other: they share the process's exit code.
describe('in a log', () => {
  test('without an answer it stops with 1 and names the option', async () => {
    const {said, say} = listen();
    const {err, code} = await runAsLog(<Card say={say} flag="--yes" />);
    expect(err).toBe('[waiting] Needs a decision. Run this in a terminal, or pass --yes.\n');
    expect(code).toBe(1);
    expect(said).toEqual([]);
  });
  test('it takes the answer the app gave', async () => {
    const {said, say} = listen();
    const {err, code} = await runAsLog(<Card say={say} unattended="yes" />);
    expect([err, code, said]).toEqual(['', undefined, ['card:yes']]);
  });
  test('but never a yes when it is dangerous', async () => {
    const {said, say} = listen();
    const {code} = await runAsLog(<Card say={say} unattended="yes" risk="high" />);
    expect([code, said]).toEqual([1, []]);
  });
});

describe.concurrent('a key that is held down', () => {
  test('starts to repeat after half a second, and still never answers the next question', async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} cards={['one', 'two']} />);
    await app.press(800, keys.enter, 400, keys.enter.repeat(10), 40);
    expect(said).toEqual(['one:yes']);
    await app.stop();
  });

  test('is not the same as pressing it again: the second try counts', async () => {
    const {said, say} = listen();
    const app = await open(<Agent say={say} cards={['one', 'two']} />);
    await app.press(800, keys.enter, 400, keys.enter, 40);
    expect(said).toEqual(['one:yes']);
    await app.press(360, keys.enter, 40);
    expect(said).toEqual(['one:yes', 'two:yes']);
    await app.stop();
  });
});

describe.concurrent('something on top of a card', () => {
  function OnTop({close}: {close(): void}) {
    useKeys([{keys: ['enter'], command: 'close'}], close);
    return <Text>on top</Text>;
  }

  test.each([true, false])('closes with Enter. Held down, it never answers what was under it (prompt: %s)', async hasPrompt => {
    const {said, say} = listen();
    function Covered() {
      const [isOpen, setOpen] = useState(true);
      return (
        <>
          <Card say={say} />
          {hasPrompt && <Prompt say={say} />}
          {isOpen && <FocusScope modal><OnTop close={() => setOpen(false)} /></FocusScope>}
        </>
      );
    }
    const app = await open(<Covered />);
    await app.press(800, keys.enter, 500, keys.enter.repeat(10), 40);
    expect(said).toEqual([]);
    await app.press(750, keys.enter, 40);
    expect(said).toEqual(['card:yes']);
    await app.stop();
  });

  test('is the card itself, opened by an Enter that is still down', async () => {
    const {said, say} = listen();
    function Opens() {
      const [isOpen, setOpen] = useState(false);
      useKeys([{keys: ['enter'], command: 'open'}], () => setOpen(true));
      return isOpen ? <FocusScope modal><Card say={say} /></FocusScope> : <Text>closed</Text>;
    }
    const app = await open(<Opens />);
    await app.press(800, keys.enter, 500, keys.enter.repeat(10), 40);
    expect(said).toEqual([]);
    await app.stop();
  });
});
