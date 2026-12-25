import {Text, useInput} from 'ink';
import {expect, test} from 'vitest';
import {startApp} from '../src/app/render-app.js';
import {makeTerm} from '../src/testing/index.js';
import {start, Turn, words, type Controls, type Entry} from './turn.js';

const text = (id: string, words: string, done = true): Entry => ({id, kind: 'text', text: words, done});

test('ctrl+o shows everything, and what arrives meanwhile appears once when it closes', async () => {
  let shown = '';
  let close = () => {};
  const {term, stop, list} = start(80, 24, {pager: full => { shown = full; return new Promise(done => { close = done; }); }});
  await term.settle();
  const first = [text('a', 'before the pager'), text('b', words.join(' '), false)];
  list(first); await term.settle();
  await term.type('\x0f');
  expect(shown).toContain('before the pager');
  expect(words.filter(word => shown.split(word).length !== 2)).toEqual([]);
  list([...first.slice(0, 1), text('b', words.join(' ')), text('c', 'while it was open')]);
  console.log('a log while it was open');
  await term.settle(80);
  expect(term.text()).not.toContain('while it was open');
  close(); await term.settle(150);
  const count = (word: string) => term.text().split(word).length - 1;
  expect([count('before the pager'), count('\nwhile it was open'), count('a log while it was open'), count('╭')]).toEqual([1, 1, 1, 1]);
  expect(words.filter(word => count(word) !== 1)).toEqual([]);
  await stop();
});

test('ctrl+c leaves with exit code 130, the cursor back and a console that works', async () => {
  const real = console.log;
  const {term, app} = start(80, 24);
  await term.settle();
  expect(console.log).not.toBe(real);
  await term.type('\x03');
  await app.waitUntilExit();
  expect(console.log).toBe(real);
  expect(process.exitCode).toBe(130);
  process.exitCode = 0;
  expect(term.bytes().lastIndexOf('\x1b[?25h')).toBeGreaterThan(term.bytes().lastIndexOf('\x1b[?25l'));
});

test('without a terminal, each finished entry is written once on its own stream', async () => {
  const out = makeTerm(80, 24);
  const err = makeTerm(80, 24);
  Object.assign(out.stdout, {isTTY: false});
  const controls: Controls = {};
  const app = startApp(<Turn look="frame" controls={controls} />, {stdout: out.stdout, stderr: err.stdout, stdin: out.stdin, env: {}});
  await out.settle();
  controls.entries!([text('a', 'half', false)]); await out.settle();
  expect(out.bytes()).toBe('');
  const all: Entry[] = [text('a', 'half and whole'), {id: 'b', kind: 'tools', calls: [{name: 'Read', running: false}], done: true}];
  controls.entries!(all); await out.settle();
  controls.entries!([...all]); await out.settle();
  app.unmount(); await app.waitUntilExit();
  expect(out.bytes()).toBe('half and whole\n');
  expect(err.bytes()).toBe('[ok] Read\n');
});

test('narrowing the window while the pager is open writes nothing into it', async () => {
  let close = () => {};
  const {term, stop, list} = start(80, 24, {pager: () => new Promise(done => { close = done; })});
  await term.settle();
  list([text('a', words.join(' '))]); await term.settle();
  await term.type('\x0f');
  const before = term.bytes();
  await term.resize(60, 24); await term.settle(400);
  expect(term.bytes()).toBe(before);
  close(); await term.settle(400);
  const count = (word: string) => term.text().split(word).length - 1;
  expect([count('╭'), count('╰'), count('Working')]).toEqual([1, 1, 1]);
  expect(words.filter(word => count(word) !== 1)).toEqual([]);
  await stop();
});

test('two apps in a row in one process, the way a tool asks one thing and then another', async () => {
  const term = makeTerm(80, 24);
  const seen: string[] = [];
  function Ask({name}: {name: string}) { useInput(input => { seen.push(name + input); }); return <Text>{name}?</Text>; }
  for (const name of ['first', 'second']) {
    const app = startApp(<Ask name={name} />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
    await term.settle(); await term.type('y');
    app.unmount(); await app.waitUntilExit();
  }
  expect(seen).toEqual(['firsty', 'secondy']);
});
