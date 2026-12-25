import {Text} from 'ink';
import {expect, test} from 'vitest';
import {startApp} from '../src/app/render-app.js';
import {makeTerm} from '../src/testing/index.js';

test('a full-screen app gives back what was on screen, also after the window changed', async () => {
  const term = makeTerm(80, 24);
  term.stdout.write('$ ls\nnotes.txt\n$ app\n');
  const app = startApp(<Text>{'═'.repeat(80)}</Text>, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {SLASHTUI_THEME: 'dark', TERM_PROGRAM: 'vscode'}}, {fullScreen: true});
  await term.settle();
  expect(term.screen().join('\n')).toContain('═');
  expect(term.screen().join('\n')).not.toContain('notes.txt');
  await term.resize(60, 24); await term.settle(400);
  app.unmount(); await app.waitUntilExit(); await term.settle();
  expect(term.screen().slice(0, 3)).toEqual(['$ ls', 'notes.txt', '$ app']);
  expect(term.text()).not.toContain('═');
});
