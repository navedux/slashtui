import {execFile, spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {describe, expect, test} from 'vitest';

// These run the built app in a real terminal session, so build first.
const root = join(import.meta.dirname, '../../..');
const hasPython = spawnSync('python3', ['--version']).status === 0;
if (!hasPython) console.warn('Skipped: every way of leaving. tools/run-in-terminal.py needs python3.');

/** ms after the last keys, or a text that has to be there first. */
type Keys = [when: number | string, keys: string][];

async function inTerminal(command: string, keys: Keys = [], {background = '', silent = ''} = {}) {
  const file = join(tmpdir(), `slashtui-${process.pid}-${Math.random().toString(36).slice(2)}`);
  const script = [join(root, 'tools/run-in-terminal.py'), '80', '24', file, JSON.stringify(keys)];
  // Afterwards the shell says which exit code it got and how the keyboard is set.
  // The trap keeps it there: ctrl+c in a pager reaches it too, and the sh of Debian and Ubuntu would leave.
  await promisify(execFile)('python3', [...script, 'sh', '-c', `trap : INT; ${command}; echo code=$?; stty -a`], {
    cwd: join(root, 'packages/core'),
    env: {...process.env, ANSWER_BG: background, SILENT: silent},
  });
  const all = await readFile(file, 'utf8');
  const [output = '', after = ''] = all.split('code=');
  return {
    output,
    code: Number.parseInt(after, 10),
    keyboard: / icanon/.test(after) && / echo[ ;]/.test(after),
    cursor: all.lastIndexOf('\x1b[?25h') >= all.lastIndexOf('\x1b[?25l'),
    typed: /typed=\[([^\]]*)\](?![\s\S]*typed=)/.exec(output)?.[1],
    appearance: /appearance=(\w+)/.exec(output)?.[1],
  };
}

const ctrlC = '\\x03';
const ctrlO = '\\x0f';

const describeIf = hasPython ? describe.concurrent : describe.skip;

describeIf('leaving in a real terminal', () => {
  test.concurrent.each([
    ['normal', 0],
    ['crash', 1],
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ])('%s', async (how, code) => {
    expect(await inTerminal(`node dist/spike/leave.js ${how}`)).toMatchObject({code, keyboard: true, cursor: true});
  });

  test.concurrent('ctrl+c', async () => {
    const result = await inTerminal('node dist/spike/leave.js wait', [['typed=[', ctrlC]]);
    expect(result).toMatchObject({code: 130, keyboard: true, cursor: true});
  });

  test.concurrent('a terminal that answers no question at all', async () => {
    const keys: Keys = [['typed=[', 'k'], ['typed=[k]', ctrlC]];
    const result = await inTerminal('node dist/spike/leave.js wait', keys, {silent: '1'});
    expect(result).toMatchObject({code: 130, keyboard: true, cursor: true, typed: 'k'});
  });

  test.concurrent('keys pressed before the app is ready are kept', async () => {
    const result = await inTerminal('node dist/spike/leave.js wait', [[60, 'hel'], ['typed=[hel]', 'lo'], ['typed=[hello]', ctrlC]]);
    expect(result.typed).toBe('hello');
  });

  test.concurrent('piped input leaves the keys to the terminal', async () => {
    const result = await inTerminal('printf "a log" | node dist/spike/leave.js wait', [['typed=[', 'k'], ['typed=[k]', ctrlC]]);
    expect(result).toMatchObject({code: 130, typed: 'k'});
  });

  test.concurrent('a light terminal says so, a silent one counts as dark', async () => {
    const [light, dark] = await Promise.all([
      inTerminal('node dist/spike/leave.js normal', [], {background: 'fafa/fafa/fafa'}),
      inTerminal('node dist/spike/leave.js normal'),
    ]);
    expect([light.appearance, dark.appearance]).toEqual(['light', 'dark']);
  });

  // Node goes on reading keys after Ink has let go of them. A pager that is slow to start showed it.
  test.concurrent.each(['', 'printf "a log" | '])('%sthe first key in a pager goes to the pager', async piped => {
    const pager = `PAGER="sh -c 'echo slow; sleep 0.7; read key </dev/tty; echo got=\\$key'"`;
    const keys: Keys = [['esc stop', ctrlO], ['slow', 'x\\n'], ['esc stop', ctrlC]];
    const {output, code} = await inTerminal(`${piped}env ${pager} node dist/spike/main.js`, keys);
    expect(output).toContain('got=x');
    expect(code).toBe(130);
  });

  test.concurrent('ctrl+o opens less, ctrl+c in there changes nothing, q comes back, and the console works after leaving', async () => {
    const keys: Keys = [['esc stop', ctrlO], ['\x1b[?1049h', ctrlC], [500, 'q'], ['esc stop', ctrlC]];
    const {output, code, keyboard} = await inTerminal('LESS= PAGER= node dist/spike/main.js', keys);
    expect(output).toContain('\x1b[?1049h');
    expect(output).toContain('Back in the shell.');
    expect({code, keyboard}).toEqual({code: 130, keyboard: true});
  });
});

test('a pipe that closes early, like `atlas list | head -1`, is no crash', async () => {
  const app = `
    import {print, useLog} from '@slashtui/core';
    import {createElement} from 'react';
    function List() { useLog({to: 'stdout', text: 'a row of the list\\n'.repeat(200000)}); return null; }
    await print(createElement(List));
    console.error('the rest of the command');`;
  const {stdout, stderr} = await promisify(execFile)('bash', ['-c', 'node --input-type=module -e "$1" | head -1; echo code=${PIPESTATUS[0]}', 'bash', app], {cwd: join(root, 'registry')});
  expect(stdout).toBe('a row of the list\ncode=0\n');
  expect(stderr).toBe('the rest of the command\n');
});
