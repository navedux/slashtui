import {Box, Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useTextEntry, type TextEntryOptions} from '../src/input/text-entry.js';
import {FocusScope, useHints} from '../src/keys/hooks.js';
import {keys, open, runAsLog} from './app.js';

type Say = (line: string) => void;

function Entry({say, label = 'Name', ...options}: Partial<TextEntryOptions> & {say: Say}) {
  const entry = useTextEntry({label, width: 30, onSubmit: text => say(`${label}:${text}`), ...options});
  if (entry.hidden) return null;
  if (entry.answer !== undefined) return <Text>done {label}={entry.answer}</Text>;
  return (
    <Box flexDirection="column">
      <Text>
        {entry.focused ? '❯' : '-'} {label}={entry.rows.join('/')}
        {entry.empty ? '(empty)' : ''}
      </Text>
      {entry.error && <Text>wrong: {entry.error}</Text>}
    </Box>
  );
}
const Hints = () => <Text>keys: {useHints().map(({label}) => label).join(', ')}</Text>;

const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};
const short = (text: string) => (text.length < 3 ? 'Too short' : undefined);
const {enter, esc, tab, left, ctrl} = keys;

describe.concurrent('a line of text', () => {
  test('Enter sends it, and the field becomes one quiet row', async () => {
    const {said, say} = listen();
    const app = await open(<Entry say={say} />);
    expect(app.rows()).toEqual(['❯ Name=(empty)']);
    await app.press('atlas', enter);
    expect(said).toEqual(['Name:atlas']);
    expect(app.rows()).toEqual(['done Name=atlas']);
    await app.press(enter, 'more', enter);
    expect(said).toEqual(['Name:atlas']);
    await app.stop();
  });

  test('an answered field hands the keys to the next one, also when all of it arrives at once', async () => {
    const {said, say} = listen();
    const app = await open(<><Entry say={say} /><Entry say={say} label="City" /></>);
    await app.press(`atlas${enter}`, 'delhi', enter);
    expect(said).toEqual(['Name:atlas', 'City:delhi']);
    await app.stop();
  });

  test('Tab moves between fields and keeps what was typed', async () => {
    const {said, say} = listen();
    const app = await open(<><Entry say={say} /><Entry say={say} label="City" /></>);
    await app.press('at', tab, 'delhi', tab, 'las', enter);
    expect(said).toEqual(['Name:atlas']);
    expect(app.rows()).toEqual(['done Name=atlas', '❯ City=delhi']);
    await app.stop();
  });

  test('Esc cancels', async () => {
    const {said, say} = listen();
    const app = await open(<Entry say={say} onCancel={() => say('cancelled')} />);
    await app.press('at', esc, 60);
    expect(said).toEqual(['cancelled']);
    await app.stop();
  });

  test('without onCancel, Esc goes to what is around it', async () => {
    const {said, say} = listen();
    const app = await open(<FocusScope onEscape={() => say('back')}><Entry say={say} /></FocusScope>);
    await app.press(esc, 60);
    expect(said).toEqual(['back']);
    await app.stop();
  });

  test('a paste into one line keeps its words and loses its line breaks', async () => {
    const {said, say} = listen();
    const app = await open(<Entry say={say} />);
    await app.press(keys.paste('one\r\n  two\n'));
    expect(said).toEqual([]);
    await app.press(enter);
    expect(said).toEqual(['Name:one two ']);
    await app.stop();
  });

  test('ctrl+j makes a new line only where there can be several', async () => {
    const {said, say} = listen();
    const app = await open(<><Entry say={say} multiline /><Entry say={say} label="City" /></>);
    await app.press('one', ctrl('j'), 'two', keys.up, 'X', enter, 'a', ctrl('j'), 'b', enter);
    expect(said).toEqual(['Name:oneX\ntwo', 'City:ab']);
    await app.stop();
  });

  test('says what is wrong on Enter, not before, and stops the moment it is right', async () => {
    const {said, say} = listen();
    const app = await open(<Entry say={say} validate={short} />);
    await app.press('at');
    expect(app.text()).not.toContain('wrong');
    await app.press(enter);
    expect(app.rows()).toEqual(['❯ Name=at', 'wrong: Too short']);
    expect(said).toEqual([]);
    await app.press('l');
    expect(app.rows()).toEqual(['❯ Name=atl']);
    await app.press(keys.backspace);
    expect(app.rows()).toEqual(['❯ Name=at', 'wrong: Too short']);
    await app.stop();
  });

  test('an app can keep the value itself, and change it', async () => {
    const {said, say} = listen();
    function Loud() {
      const [value, setValue] = useState('');
      return <Entry say={say} value={value} onChange={next => setValue(next.toUpperCase())} />;
    }
    const app = await open(<Loud />);
    await app.press('a', 'b', enter);
    expect(said).toEqual(['Name:AB']);
    await app.stop();
  });

  test('the cursor stays where someone types, also when the app changes the text', async () => {
    const {said, say} = listen();
    function Kept({change}: {change(text: string): string}) {
      const [value, setValue] = useState('');
      return <Entry say={say} value={value} onChange={next => setValue(change(next))} />;
    }
    const loud = await open(<Kept change={text => text.toUpperCase()} />);
    await loud.press('abc', left, left, 'x', 'y', enter);
    const digits = await open(<Kept change={text => text.replaceAll(/\D/g, '')} />);
    await digits.press('123', left, left, 'a', '9', enter);
    expect(said).toEqual(['Name:AXYBC', 'Name:1923']);
    await Promise.all([loud.stop(), digits.stop()]);
  });

  test('a value from outside can carry nothing a terminal acts on', async () => {
    const {said, say} = listen();
    const app = await open(<Entry say={say} defaultValue={'a\x1b[31mb\nc'} />);
    await app.press(enter);
    expect(said).toEqual(['Name:ab c']);
    await app.stop();
  });

  test('a field that is off takes no keys', async () => {
    const {said, say} = listen();
    const app = await open(<><Entry say={say} disabled defaultValue="fixed" /><Entry say={say} label="City" /></>);
    await app.press('x', enter);
    expect(said).toEqual(['City:x']);
    expect(app.rows()).toEqual(['- Name=fixed', 'done City=x']);
    await app.stop();
  });

  test('a long value scrolls inside its rows, with the end in view', async () => {
    const {say} = listen();
    const app = await open(<Entry say={say} width={10} maxRows={2} />);
    await app.press('aaaaaaaaaabbbbbbbbbbcccccccccc');
    expect(app.rows()).toEqual(['❯ Name=bbbbbbbbbb/cccccccccc']);
    await app.stop();
  });
});

describe.concurrent('a secret', () => {
  const secret = 'hunter2-Zebra';

  test('never reaches the terminal', async () => {
    const {said, say} = listen();
    const app = await open(<><Entry say={say} label="Token" mask="•" validate={text => (text.length < 14 ? 'Too short' : undefined)} /><Hints /></>);
    await app.press(...secret, ctrl('r'), enter, '!', enter);
    expect(said).toEqual([`Token:${secret}!`]);
    expect(app.rows()[0]).toBe('done Token=********');
    for (let from = 0; from + 4 <= secret.length; from++) expect(app.bytes()).not.toContain(secret.slice(from, from + 4));
    expect(app.bytes()).toContain('•••');
    await app.stop();
  });

  test('an empty mask shows nothing at all', async () => {
    const {said, say} = listen();
    const app = await open(<Entry say={say} mask="" />);
    await app.press('s3cret');
    expect(app.rows()[0]).toBe('❯ Name=');
    await app.press(enter);
    expect(app.bytes()).not.toContain('s3');
    expect(said).toEqual(['Name:s3cret']);
    await app.stop();
  });

  test('ctrl+r shows it where the app allows that, and sending hides it again', async () => {
    const {say} = listen();
    const app = await open(<><Entry say={say} label="Token" mask="•" revealToggle /><Hints /></>);
    await app.press(secret);
    expect(app.rows()).toEqual([`❯ Token=${'•'.repeat(secret.length)}`, 'keys: confirm, show']);
    await app.press(ctrl('r'));
    expect(app.rows()).toEqual([`❯ Token=${secret}`, 'keys: confirm, hide']);
    await app.press(ctrl('r'));
    expect(app.rows()[0]).toBe(`❯ Token=${'•'.repeat(secret.length)}`);
    await app.press(ctrl('r'), enter);
    expect(app.rows()[0]).toBe('done Token=********');
    await app.stop();
  });
});

// One after the other: a process has one exit code.
describe('a line of text in a log', () => {
  test('takes the answer it has', async () => {
    const {said, say} = listen();
    const {out, err, code} = await runAsLog(<><Entry say={say} value="atlas" validate={short} /><Entry say={say} label="Token" mask="•" defaultValue="hunter2" /></>);
    expect({out, err, code}).toEqual({out: '', err: 'Name: atlas\nToken: ********\n', code: undefined});
    expect(said).toEqual(['Name:atlas', 'Token:hunter2']);
  });

  test('without one it names the option and leaves', async () => {
    const {said, say} = listen();
    const {err, code} = await runAsLog(<Entry say={say} label="Project name" flag="--name" />);
    expect(err).toBe('[waiting] Project name needs an answer. Run this in a terminal, or pass --name.\n');
    expect(code).toBe(1);
    expect(said).toEqual([]);
  });

  test('a wrong one is said and never sent', async () => {
    const {said, say} = listen();
    const {err, code} = await runAsLog(<Entry say={say} value="at" validate={short} />);
    expect(err).toBe('[error] Name: Too short\n');
    expect(code).toBe(1);
    expect(said).toEqual([]);
  });

  test('a screen reader hears each answer once', async () => {
    const {say} = listen();
    const app = await open(<><Entry say={say} /><Entry say={say} label="City" /></>, {env: {SLASHTUI_SCREEN_READER: '1'}});
    await app.press('atlas', enter);
    expect(app.rows()).toEqual(['Name: atlas', '❯ City=(empty)']);
    await app.stop();
  });

  test('and that a secret is there, not what it is and not eight stars', async () => {
    const {say} = listen();
    const app = await open(<Entry say={say} label="Token" mask="*" />, {env: {SLASHTUI_SCREEN_READER: '1'}});
    await app.press('atl_4f9c2', enter);
    expect(app.rows()).toEqual(['Token: hidden']);
    await app.stop();
  });
});
