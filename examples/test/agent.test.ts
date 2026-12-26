import {describe, expect, test} from 'vitest';
import {run} from './run.js';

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
    const {stdout, stderr, code} = await run('agent', '--no-color');
    expect(stdout).toBe('');
    expect(stderr).toContain('Say what to do');
    expect(code).toBe(1);
  });
});
