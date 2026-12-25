import {execFile} from 'node:child_process';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {describe, expect, test} from 'vitest';

// These run the built examples, so build first.
const run = async (example: string, ...args: string[]) => {
  const main = join(import.meta.dirname, '../dist', example, 'main.js');
  const env = {...process.env, FORCE_COLOR: undefined};
  try {
    return {...(await promisify(execFile)('node', [main, ...args], {env})), code: 0};
  } catch (error) {
    return error as {stdout: string; stderr: string; code: number};
  }
};

describe.concurrent('the agent, with its output in a file', () => {
  test('--yes: only the answer on stdout', async () => {
    const {stdout, stderr, code} = await run('agent', 'why does it fail?', '--yes');
    expect(stdout).toMatch(/^I'll read the test first[^\n]+\n\nFound it\.[^\n]+\n\nFixed\.[^\n]+\n$/);
    expect(stderr).toContain('[ok] Read src/pay/charge.ts (9ms)');
    expect(stdout + stderr).not.toContain('\x1b');
    expect(code).toBe(0);
  });

  test('without --yes: exit code 1, and the way to answer', async () => {
    const {stderr, code} = await run('agent', 'why does it fail?');
    expect(stderr.trimEnd().split('\n').at(-1)).toBe('[waiting] Needs a decision. Run this in a terminal, or pass --yes.');
    expect(code).toBe(1);
  });

  test('without a request: exit code 1, and how to give one', async () => {
    const {stdout, stderr, code} = await run('agent');
    expect(stdout).toBe('');
    expect(stderr).toContain('Say what to do');
    expect(code).toBe(1);
  });
});
