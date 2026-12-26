import {execFile} from 'node:child_process';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';

const main = join(import.meta.dirname, '../dist/packages/demo/src/main.js');

/** Runs the built command without a terminal, the way `| cat` and CI do. */
const run = (...args: string[]) =>
  new Promise<{stdout: string; stderr: string; code: number | null}>(done => {
    const child = execFile('node', [main, ...args], {timeout: 15_000, env: {...process.env, FORCE_COLOR: undefined, CI: '1'}}, (_error, stdout, stderr) => done({stdout, stderr, code: child.exitCode}));
  });

describe.concurrent('the command, without a terminal', () => {
  test('prints every part and leaves', async () => {
    const {stdout, stderr, code} = await run();
    expect(stdout).toMatch(/^prompt-box +PromptBox +Where someone types to an agent/m);
    expect(stderr).toContain('Run it in a terminal');
    expect(stdout + stderr).not.toContain('\x1b');
    expect(code).toBe(0);
  });

  test('one part prints what it would in a log, and how to add it on stderr', async () => {
    const {stdout, stderr, code} = await run('key-value-list');
    expect(stdout).toContain('Region: Frankfurt');
    expect(stdout).not.toContain('shadcn');
    expect(stderr).toContain('npx shadcn@latest add https://slashui.dev/r/key-value-list.json');
    expect(code).toBe(0);
  });

  test('a question nobody can answer has exit code 1, as in any app', async () => {
    const {stderr, code} = await run('select');
    expect(stderr).toContain('--template');
    expect(code).toBe(1);
  });

  test('a name in other words is the same part, and a wrong one gets a suggestion', async () => {
    expect((await run('KeyValueList')).stdout).toContain('Region: Frankfurt');
    const {stdout, stderr, code} = await run('promt-box');
    expect(stdout).toBe('');
    expect(stderr).toBe('[error] There is no part called "promt-box". Did you mean prompt-box?\n');
    expect(code).toBe(1);
    expect((await run('spaceship')).stderr).toBe('[error] There is no part called "spaceship". Run slashtui | cat to see all of them.\n');
  });

  // The guide about logs says that every app takes this one.
  test('--no-color is an option like in any other command', async () => {
    const {stdout, code} = await run('key-value-list', '--no-color');
    expect(stdout).toContain('Region: Frankfurt');
    expect(code).toBe(0);
  });

  test('--help, --version and a theme it does not know', async () => {
    const help = await run('--help');
    expect(help.stdout).toContain('npx slashtui');
    expect(help.stdout).toContain('--theme');
    expect(help.code).toBe(0);
    expect((await run('--version')).stdout).toMatch(/^\d+\.\d+\.\d+\n$/);
    expect(await run('--theme', 'moon')).toMatchObject({stdout: '', stderr: '[error] --theme is slash, midnight, paper, tokyo-night, catppuccin, gruvbox, nord, commander, phosphor or high-contrast, not "moon"\n', code: 1});
    expect(await run('--them', 'moon')).toMatchObject({stdout: '', code: 1});
  });
});
