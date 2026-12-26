import {Text} from 'ink';
import {useEffect, useState} from 'react';
import {expect, test} from 'vitest';
import {startApp} from '../src/app/render-app.js';
import {useSession} from '../src/app/session.js';
import {useFocusable, useKeys} from '../src/keys/hooks.js';
import {makeTerm} from '../src/testing/index.js';
import {keys, open, wait} from './app.js';

// A part finds out that it has the keys right after it was drawn for the first time.
function Question({name, onDone}: {name: string; onDone?(): void}) {
  const focus = useFocusable();
  useKeys([{keys: ['enter'], command: 'done'}], () => onDone?.(), {focus});
  return <Text>{name} {focus.focused ? 'has the keys' : 'waits'}</Text>;
}
function Two() {
  const [next, setNext] = useState(false);
  return next ? <Question key="b" name="b" /> : <Question key="a" name="a" onDone={() => setNext(true)} />;
}

test('the first picture of an app is the right one', async () => {
  const app = await open(<Question name="a" />);
  expect(app.rows()).toEqual(['a has the keys']);
  expect(app.bytes()).not.toContain('waits');
  await app.stop();
});

test('the next question is never shown without the keys, not even for a moment', async () => {
  const app = await open(<Two />);
  await app.type(keys.enter);
  expect(app.rows()).toEqual(['b has the keys']);
  expect(app.bytes()).not.toContain('b waits');
  await app.stop();
});

// Two parts of one change. React draws after the first, and Ink's next picture is 33 ms away.
function Both({how}: {how: string}) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  useKeys([{keys: ['x'], command: 'go'}], async () => {
    setA(1);
    if (how === 'in an effect') return;
    await undefined;
    setB(1);
  });
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- what this test is about
    if (how === 'in an effect') setB(a);
  }, [a, how]);
  return <Text>{a} and {b}</Text>;
}
test.each(['in an effect', 'after an await'])('what changes %s is in the same picture', async how => {
  const app = await open(<Both how={how} />);
  await app.type('x');
  expect(app.rows()).toEqual(['1 and 1']);
  expect(app.bytes()).not.toContain('1 and 0');
  await app.stop();
});

test('an app that ends before its first picture still says what it had to say, and gives the cursor back', async () => {
  const term = makeTerm(80, 24);
  const app = startApp(<Text>that was all</Text>, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
  app.unmount();
  await app.waitUntilExit();
  await term.settle();
  expect(term.text()).toContain('that was all');
  expect(term.bytes().lastIndexOf('\x1b[?25h')).toBeGreaterThan(term.bytes().lastIndexOf('\x1b[?25l'));
});

test('a program that gets the terminal before the first picture keeps what it wrote', async () => {
  const term = makeTerm(80, 24);
  const Lender = () => {
    const {lend} = useSession();
    useEffect(() => void lend(async () => void term.stdout.write('the program says hello\r\n')), [lend]);
    return <Text>the app</Text>;
  };
  const app = startApp(<Lender />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
  await wait(300);
  await term.settle();
  expect(term.text().trimEnd().split('\n')).toEqual(['the program says hello', 'the app']);
  app.unmount();
  await app.waitUntilExit();
});

test('an app that breaks in its first picture shows the error, and gives the cursor back', async () => {
  const term = makeTerm(80, 24);
  const Broken = () => {
    throw new Error('no such file');
  };
  const app = startApp(<Broken />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
  await expect(app.waitUntilExit()).rejects.toThrow('no such file');
  await term.settle();
  expect(term.text()).toContain('no such file');
  expect(term.bytes().lastIndexOf('\x1b[?25h')).toBeGreaterThan(term.bytes().lastIndexOf('\x1b[?25l'));
});
