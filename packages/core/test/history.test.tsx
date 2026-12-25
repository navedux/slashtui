import {describe, expect, test} from 'vitest';
import {Text} from 'ink';
import {Scrollback} from '../src/history/scrollback.js';
import {startApp} from '../src/app/render-app.js';
import {useHints} from '../src/keys/hooks.js';
import {makeTerm, openApp, runAsLog} from '../src/testing/index.js';
import {start, words} from './turn.js';

const rowsWith = (text: string, word: string) => text.split('\n').filter(row => row.includes(word)).length;

describe('history', () => {
  test.each([[80, 24], [48, 16], [120, 40]])('a scripted turn at %ix%i is printed once and in order', async (columns, rows) => {
    const {term, stop, put, draft} = start(columns, rows);
    await term.settle();
    const text = words.join(' ');
    let line = 0;
    const calls = ['read-a', 'read-b', 'read-c'].map(name => ({name, running: true}));
    for (let n = 60; n < text.length + 60; n += 60) {
      put({id: 'answer', kind: 'text', text: text.slice(0, n), done: n >= text.length});
      if (n > 300 && n <= 900) put({id: 'tools', kind: 'tools', calls: calls.map((call, i) => ({...call, running: n < [900, 600, 480][i]!})), done: n >= 900});
      if (line < 60) for (const print of [console.log, console.error]) print(`log-${columns}-${String(line++).padStart(2, '0')}-end`);
      draft('also check the refund path'.slice(0, n / 60));
      expect(term.stdout.listenerCount('resize')).toBeGreaterThan(0);
      await term.settle(34);
      expect(term.cursor().row).toContain('❯');
    }
    await term.settle(100);
    const all = term.text();
    expect(words.filter(word => rowsWith(all, word) !== 1)).toEqual([]);
    expect(words.map(word => all.indexOf(word))).toEqual(words.map(word => all.indexOf(word)).toSorted((a, b) => a - b));
    expect(['read-a', 'read-b', 'read-c'].map(name => all.indexOf(`✓ ${name}`))).toEqual(['read-a', 'read-b', 'read-c'].map(name => all.indexOf(`✓ ${name}`)).toSorted((a, b) => a - b));
    expect(Array.from({length: 60}, (_, i) => rowsWith(all, `log-${columns}-${String(i).padStart(2, '0')}-end`))).toEqual(Array(60).fill(1));
    expect([rowsWith(all, '╭'), rowsWith(all, 'Working')]).toEqual([1, 1]);
    expect(all).not.toContain('◌');
    expect(term.bytes()).not.toMatch(/\x1b\[[23]J/);
    expect(term.cursor()).toEqual({x: 4 + 26, row: expect.stringContaining('❯ also check the refund path')});
    await stop();
  });

  test('200 running rows never push the prompt off the screen', async () => {
    for (const rows of [24, 16, 10]) {
      const {term, stop, put} = start(80, rows);
      await term.settle();
      put({id: 'tools', kind: 'tools', calls: Array.from({length: 200}, (_, i) => ({name: `job-${i}`, running: true})), done: false});
      await term.settle(80);
      const screen = term.screen().join('\n');
      expect(screen).toContain('job-199');
      expect(screen).toContain('╭'); expect(screen).toContain('╰'); expect(screen).toContain('Working');
      expect(term.text()).not.toContain('job-0\n');
      await stop();
    }
  });

  test('a second Scrollback is an error, because Ink would silently drop it', async () => {
    const term = makeTerm(80, 24);
    const one = <Scrollback entries={[{id: 'a'}]} draw={() => ({blocks: [{key: 'a', node: <Text>a</Text>, end: 1}], settled: 1, done: true})} log={() => null} />;
    const app = startApp(<>{one}{one}</>, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
    await expect(app.waitUntilExit()).rejects.toThrow('An app can have one Scrollback');
  });

  test('two entries with one id is an error, because one of them would never print', async () => {
    const term = makeTerm(80, 24);
    const app = startApp(<Scrollback entries={[{id: 'a'}, {id: 'a'}]} draw={() => ({blocks: [], settled: 0, done: true})} log={() => null} />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark'}});
    await expect(app.waitUntilExit()).rejects.toThrow('Two entries have the same id');
  });
});

test('in a log, one answer after another has an empty line between them, like paragraphs', async () => {
  const log = ({id}: {id: string}) => ({to: id === 'work' ? 'stderr' as const : 'stdout' as const, text: id});
  const app = <Scrollback entries={[{id: 'one'}, {id: 'work'}, {id: 'two'}]} draw={() => ({blocks: [], settled: 0, done: true})} log={log} />;
  const {out, err} = await runAsLog(app, {ms: 50});
  expect(out).toBe('one\n\ntwo\n');
  expect(err).toBe('work\n');
});

test('ctrl+o is offered once there is something to read', async () => {
  function Hints() {
    return <Text>hints: {useHints().map(({label}) => label).join(', ')}</Text>;
  }
  const draw = ({id}: {id: string}) => ({blocks: [{key: id, node: <Text>{id}</Text>, end: 1}], settled: 0, done: true});
  const show = async (entries: {id: string}[]) => {
    const app = await openApp(<><Scrollback entries={entries} draw={draw} log={() => null} /><Hints /></>);
    const rows = app.rows();
    await app.stop();
    return rows.at(-1);
  };
  expect(await show([])).toBe('hints:');
  expect(await show([{id: 'one'}])).toBe('hints: full history');
});
