import {Text, useInput} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {startApp} from '../src/app/render-app.js';
import {openKeyboard} from '../src/keys/keyboard.js';
import {makeTerm} from '../src/testing/index.js';
import {safeText} from '../src/text/safe.js';
import {start, words, type Entry} from './turn.js';

const count = (text: string, word: string) => text.split(word).length - 1;
const answer = (id: string, text: string, done = true): Entry => ({id, kind: 'text', text, done});

describe('text that tries to get a code through', () => {
  const colorCode = /\x1b\[[\d;:]*m/g;
  const controls = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/;

  test.each([
    ['a\x1b\x00[2Jb', 'a[2Jb'],
    ['a\x1b\x07[2Jb', 'a[2Jb'],
    ['a\x1b\x1b[0m[2Jb', 'a\x1b[0m[2Jb\x1b[0m'],
    ['a\x1b[\x008mb', 'a[8mb'],
    ['a\x1b[8:0mb', 'ab'],
  ])('%j with colours', (hostile, safe) => {
    expect(safeText(hostile, {colors: true})).toBe(safe);
  });

  test('any mix of the dangerous pieces leaves only colour codes', () => {
    const pieces = ['\x1b', '\x1b[', '[', ']', 'm', '8', '2J', '0', ';', ':', '\x00', '\x07', '\x9b', '\x9d', '\x9c', '\\', 'a', '\r', '\n', '38;5;', '\x1b[31m'];
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647);
    for (let i = 0; i < 20_000; i++) {
      const hostile = Array.from({length: 1 + (next() % 9)}, () => pieces[next() % pieces.length]).join('');
      const safe = safeText(hostile, {colors: true});
      expect(controls.test(safe.replace(colorCode, '')), JSON.stringify(hostile)).toBe(false);
      for (const [code] of safe.matchAll(colorCode)) expect(code, JSON.stringify(hostile)).not.toMatch(/^\x1b\[(?:0;)*8(?:[:;m])/);
      expect(controls.test(safeText(hostile)), JSON.stringify(hostile)).toBe(false);
    }
  });

  test('an approval card shows what is hidden, and drops nothing', () => {
    expect(safeText('ls # \x1b]0;x\nrm -rf ~ #\x07', {reveal: true})).toBe('ls # ⟨U+001B⟩]0;x\nrm -rf ~ #⟨U+0007⟩');
    expect(safeText('ls \x1b[8m; rm', {reveal: true})).toBe('ls ⟨U+001B⟩[8m; rm');
    expect(safeText('echo\rrm -rf ~\r\n', {reveal: true})).toBe('echo⟨U+000D⟩rm -rf ~\n');
    expect(safeText('a\u200cb\u200dc\u2800d', {reveal: true})).toBe('a⟨U+200C⟩b⟨U+200D⟩c⟨U+2800⟩d');
    expect(safeText('👩‍💻 👩🏽‍💻 ❤️‍🔥', {reveal: true})).toBe('👩‍💻 👩🏽‍💻 ❤️‍🔥');
  });

  test('a very long hostile text takes no time', () => {
    const began = performance.now();
    safeText('\x9d'.repeat(50_000) + '\x1ba', {colors: true});
    safeText('\t'.repeat(50_000));
    expect(performance.now() - began).toBeLessThan(300);
  });
});

describe('replies cut in two', () => {
  test('a late colour reply cut right after its first character is not typed', async () => {
    const reply = '\x1b]11;rgb:1e1e/1e1e/1e1e\x1b\\';
    const term = makeTerm(80, 24);
    const keyboard = openKeyboard(term.stdin, term.stdout);
    let got = '';
    expect(await keyboard.ask('?', /11;rgb/, 1)).toBeUndefined();
    keyboard.stream.addListener('readable', () => {
      for (let chunk; (chunk = keyboard.stream.read() as string | null) !== null; ) got += chunk;
    });
    void term.type('a' + reply.slice(0, 1));
    await term.type(reply.slice(1) + 'b');
    void term.type('\x1b[24');
    await term.type(';80R');
    void term.type('\x1b[');
    await term.type('24;80Rc');
    expect(got).toBe('abc');
  });
});

describe('history', () => {
  test('taking back the newest entry prints nothing again', async () => {
    const {term, stop, list} = start(80, 24);
    await term.settle();
    const [a, b, c, d] = ['one-a', 'two-b', 'three-c', 'four-d'].map(text => answer(text, text)) as [Entry, Entry, Entry, Entry];
    for (const all of [[a, b, c], [a, b], [a, b, d]]) {
      list(all);
      await term.settle();
    }
    expect(['one-a', 'two-b', 'three-c', 'four-d'].map(text => count(term.text(), text))).toEqual([1, 1, 1, 1]);
    await stop();
  });

  test('an entry put in front of a half-printed one repeats nothing', async () => {
    const {term, stop, list} = start(80, 24);
    await term.settle();
    list([answer('b', words.slice(0, 100).join(' '), false)]);
    await term.settle();
    list([answer('a', 'put in front'), answer('b', words.slice(0, 100).join(' '))]);
    await term.settle();
    expect(words.slice(0, 100).filter(word => count(term.text(), word) !== 1)).toEqual([]);
    expect(count(term.text(), 'put in front')).toBe(1);
    await stop();
  });

  test('leaving under 40 columns still prints what is finished', async () => {
    const {term, stop, put} = start(80, 24);
    await term.settle();
    await term.resize(35, 24);
    await term.settle(400);
    put(answer('a', 'the last thing it said'));
    await term.settle();
    await stop();
    await term.settle();
    expect(count(term.text(), 'the last thing it said')).toBe(1);
  });
});

describe('a very narrow window', () => {
  test('through 15 columns and back while text streams, the app goes on', async () => {
    const {term, stop, put} = start(80, 24);
    await term.settle();
    for (let i = 0; i < 40; i++) {
      put(answer('a', words.slice(0, 20 + i * 5).join(' '), false));
      if (i === 10) await term.resize(15, 24);
      if (i === 25) await term.resize(80, 24);
      await term.settle(20);
    }
    await term.settle(1300);
    put(answer('a', words.join(' ')));
    await term.settle(1300);
    expect(term.screen().join('\n')).toContain('w0329');
    expect(term.screen().join('\n')).toContain('Working');
    await stop();
  });
});

describe('the pager', () => {
  test('one that cannot open says so, and the app goes on', async () => {
    const {term, stop, list} = start(80, 24, {pager: () => Promise.reject(new Error("Couldn't open nosuchpager."))});
    await term.settle();
    list([answer('a', 'before')]);
    await term.settle();
    await term.type('\x0f');
    await term.settle(200);
    list([answer('a', 'before'), answer('b', 'and after')]);
    await term.settle();
    expect(['before', "Couldn't open nosuchpager.", 'and after'].map(text => count(term.text(), text))).toEqual([1, 1, 1]);
    await stop();
  });

  test('leaving while it is open waits for it, and loses nothing', async () => {
    let close = () => {};
    const {term, app, list} = start(80, 24, {pager: () => new Promise(done => { close = done; })});
    await term.settle();
    list([answer('a', 'before')]);
    await term.settle();
    await term.type('\x0f');
    list([answer('a', 'before'), answer('b', 'finished meanwhile')]);
    console.log('a log meanwhile');
    await term.settle();
    app.unmount();
    await term.settle(300);
    expect(term.text()).not.toContain('meanwhile');
    close();
    await app.waitUntilExit();
    await term.settle();
    expect(['finished meanwhile', 'a log meanwhile'].map(text => count(term.text(), text))).toEqual([1, 1]);
  });
});

test('escape still arrives as a key', async () => {
  const term = makeTerm(80, 24);
  function App() {
    const [seen, see] = useState('');
    useInput((_input, key) => { if (key.escape) see(text => text + 'esc '); });
    return <Text>[{seen}]</Text>;
  }
  const app = startApp(<App />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
  await term.settle();
  for (let i = 0; i < 2; i++) {
    await term.type('\x1b');
    await term.settle(150);
  }
  expect(term.text()).toContain('[esc esc ]');
  app.unmount();
  await app.waitUntilExit();
});
