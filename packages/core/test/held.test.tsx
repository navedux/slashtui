import {Box, Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useDecision} from '../src/input/decision.js';
import {usePalette} from '../src/input/palette.js';
import {usePrompt} from '../src/input/prompt.js';
import {useRows} from '../src/input/rows.js';
import {useSelect} from '../src/input/select.js';
import {useTextEntry} from '../src/input/text-entry.js';
import type {OpenApp} from '../src/testing/index.js';
import {keys, open, wait} from './app.js';

type Say = (line: string) => void;
const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};
const {enter, esc, tab, ctrl} = keys;
/** A keyboard waits a moment, and then repeats. */
async function hold(app: OpenApp, key: string, first = 480) {
  for (const pause of [first, 40, 40, 40]) {
    void app.type(key);
    await wait(pause);
  }
  await app.settle();
}

function Prompt({say}: {say: Say}) {
  const prompt = usePrompt({width: 40, onSubmit: ({text}) => say(`sent:${text}`)});
  return prompt.hidden ? null : <Text>prompt {prompt.rows.join('/')}</Text>;
}
function Palette({say}: {say: Say}) {
  const palette = usePalette({commands: [{id: 'deploy', label: 'Deploy', run: () => say('run:deploy')}]});
  return <Text>{palette.open ? 'palette' : 'closed'}</Text>;
}
function Choice({name, say}: {name: string; say: Say}) {
  const select = useSelect({label: name, options: [{value: 'a', label: 'A'}, {value: 'b', label: 'B'}], onSubmit: value => say(`${name}:${value}`)});
  return <Text>{name} {select.answer ?? '?'}</Text>;
}
function Rows({say}: {say: Say}) {
  const rows = useRows({rows: [{}, {}], onPick: index => say(`row:${index}`)});
  return <Text>{rows.rows.length} rows</Text>;
}

describe.concurrent('a key that is still down', () => {
  test('Enter in the palette never sends the draft under it', async () => {
    const {said, say} = listen();
    const app = await open(<><Prompt say={say} /><Palette say={say} /></>);
    await app.press('half a draft', ctrl('k'));
    await hold(app, enter);
    expect(said).toEqual(['run:deploy']);
    // Pressed again, it's meant.
    await app.press(200, enter);
    expect(said).toEqual(['run:deploy', 'sent:half a draft']);
    await app.stop();
  });

  test('runs a command once, also when the app closes the palette late', async () => {
    const {said, say} = listen();
    function App() {
      const [isOpen, setOpen] = useState(true);
      usePalette({commands: [{id: 'deploy', label: 'Deploy', run: () => say('run:deploy')}], open: isOpen, onOpenChange: next => void setTimeout(() => setOpen(next), 200)});
      return <Text>{isOpen ? 'open' : 'closed'}</Text>;
    }
    const app = await open(<App />);
    await hold(app, enter, 40);
    await app.press(300);
    expect(said).toEqual(['run:deploy']);
    await app.stop();
  });

  test('Enter answers one question, and picks nothing in what comes after it', async () => {
    const {said, say} = listen();
    function App() {
      const [chosen, setChosen] = useState(false);
      return <><Choice name="first" say={line => (say(line), setChosen(true))} />{chosen && <Rows say={say} />}</>;
    }
    const app = await open(<App />);
    await hold(app, enter);
    expect(said).toEqual(['first:a']);
    await app.press(200, enter);
    expect(said).toEqual(['first:a', 'row:0']);
    await app.stop();
  });

  test('Esc closes one thing', async () => {
    const {said, say} = listen();
    function Under() {
      useTextEntry({label: 'Name', width: 20, onCancel: () => say('cancelled')});
      return null;
    }
    const app = await open(<><Under /><Palette say={say} /></>);
    await app.press(ctrl('k'));
    await hold(app, esc);
    expect(said).toEqual([]);
    await app.press(200, esc, 60);
    expect(said).toEqual(['cancelled']);
    await app.stop();
  });
});

function Field({say, name = 'Name'}: {say: Say; name?: string}) {
  const entry = useTextEntry({label: name, width: 30, onSubmit: text => say(`${name}:${text}`)});
  return <Text>{entry.focused ? '❯' : ' '}{name} {entry.answer ?? entry.rows.join('')}</Text>;
}
function Card({say}: {say: Say}) {
  const [answer, setAnswer] = useState<'yes' | 'no'>();
  const card = useDecision({
    id: 'update',
    options: [{value: 'yes', label: 'Yes', key: 'y'}, {value: 'no', label: 'No', key: 'n', cancels: true}],
    resolved: answer,
    onDecide(value) {
      say(value);
      setAnswer(value);
    },
  });
  return card.visible ? <Text>update? {card.active ? 'has the keys' : 'waits'}</Text> : null;
}
/** A question that comes up while someone types. */
function Late({say, after = 60, fields = ['Name']}: {say: Say; after?: number; fields?: string[]}) {
  const [asks, setAsks] = useState(false);
  useState(() => setTimeout(() => setAsks(true), after));
  return <Box flexDirection="column">{fields.map(name => <Field key={name} name={name} say={say} />)}{asks && <Card say={say} />}</Box>;
}

describe.concurrent('a question that comes up while someone types in a field', () => {
  test('waits, and takes no letter and no Enter of theirs', async () => {
    const {said, say} = listen();
    const app = await open(<Late say={say} after={150} />);
    await app.press('hel', 200, 'lo there', 700);
    expect(app.rows()).toEqual(['❯Name hello there', 'update? waits']);
    await app.press(enter, 60);
    expect(said).toEqual(['Name:hello there']);
    expect(app.rows()).toEqual([' Name hello there', 'update? has the keys']);
    await app.press(800, enter);
    expect(said).toEqual(['Name:hello there', 'yes']);
    await app.stop();
  });

  test('Tab goes to it, and the answer gives the keys back to the same field', async () => {
    const {said, say} = listen();
    const app = await open(<Late say={say} fields={['First', 'Second']} after={600} />);
    await app.press(tab, 'half', 800);
    expect(app.rows()).toEqual([' First', '❯Second half', 'update? waits']);
    await app.press(tab);
    expect(app.rows().at(-1)).toBe('update? has the keys');
    await app.press(400, enter);
    expect(said).toEqual(['yes']);
    expect(app.rows()).toEqual([' First', '❯Second half']);
    await app.press('!', enter);
    expect(said).toEqual(['yes', 'Second:half!']);
    await app.stop();
  });

  test('takes the keys in a quiet moment, and gives them back to whoever types on', async () => {
    const {said, say} = listen();
    const app = await open(<Late say={say} />);
    await app.press(700);
    expect(app.rows().at(-1)).toBe('update? has the keys');
    await app.press('yes');
    expect(said).toEqual([]);
    expect(app.rows()).toEqual(['❯Name yes', 'update? waits']);
    await app.stop();
  });
});
