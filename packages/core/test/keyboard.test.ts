import {expect, test} from 'vitest';
import {openKeyboard} from '../src/keys/keyboard.js';
import {findAppearance} from '../src/terminal/appearance.js';
import {makeTerm} from '../src/testing/index.js';

const question = '\x1b]11;?\x1b\\';
const answer = /11;rgb:([\da-f]+)\/([\da-f]+)\/([\da-f]+)/i;
const reply = '\x1b]11;rgb:1e1e/1e1e/1e1e\x1b\\';

function open() {
  const term = makeTerm(80, 24);
  const keyboard = openKeyboard(term.stdin, term.stdout);
  let got = '';
  const read = () => { for (let chunk; (chunk = keyboard.stream.read() as string | null) !== null;) got += chunk; };
  return {term, keyboard, listen: () => keyboard.stream.addListener('readable', read), got: () => got};
}

test('an answer in time', async () => {
  const {term, keyboard, listen, got} = open();
  const asked = keyboard.ask(question, answer, 100);
  await term.type(reply);
  expect((await asked)?.[1]).toBe('1e1e');
  listen(); await term.settle();
  expect(got()).toBe('');
});

test('an answer that comes late never reaches the prompt, wherever it is cut', async () => {
  for (let cut = 2; cut <= reply.length; cut++) {
    const {term, keyboard, listen, got} = open();
    expect(await keyboard.ask(question, answer, 1)).toBeUndefined();
    listen();
    void term.type('a' + reply.slice(0, cut)); await term.type(reply.slice(cut) + 'b');
    await term.settle(10);
    expect(got(), `cut after ${cut}`).toBe('ab');
  }
});

test('keys pressed before the app is ready are kept', async () => {
  const {term, keyboard, listen, got} = open();
  const asked = keyboard.ask(question, answer, 30);
  await term.type('hel'); await asked; await term.type('lo');
  listen(); await term.settle();
  expect(got()).toBe('hello');
});

test('option+] is a key, not a reply', async () => {
  const {term, listen, got} = open();
  listen(); await term.type('\x1b]'); await term.settle(80);
  expect(got()).toBe('\x1b]');
  await term.type('\x1b'); expect(got()).toBe('\x1b]\x1b');
});

test('light or dark: the first setting that is there wins', async () => {
  const ask = (color?: string) => () => Promise.resolve(answer.exec(color ?? '') ?? undefined);
  const light = '11;rgb:fafa/fafa/fafa', dark = '11;rgb:1e1e/1e1e/2e2e';
  expect(await findAppearance({setting: 'dark', env: {SLASHTUI_THEME: 'light'}, ask: ask(light)})).toBe('dark');
  expect(await findAppearance({env: {SLASHTUI_THEME: 'light'}, ask: ask(dark)})).toBe('light');
  expect(await findAppearance({env: {COLORFGBG: '15;0'}, ask: ask(light)})).toBe('light');
  expect(await findAppearance({env: {COLORFGBG: '0;15'}, ask: ask(dark)})).toBe('dark');
  expect(await findAppearance({env: {COLORFGBG: '0;15'}, ask: ask()})).toBe('light');
  expect(await findAppearance({env: {}, ask: ask()})).toBe('dark');
});
