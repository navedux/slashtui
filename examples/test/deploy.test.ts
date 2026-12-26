import {describe, expect, test} from 'vitest';
import {run} from './run.js';

describe.concurrent('deploy, with its output in a file', () => {
  test('to staging: only the address on stdout', async () => {
    const {stdout, stderr, code} = await run('deploy', '--env', 'staging');
    expect(stdout).toBe('https://staging.atlas.example.com\n');
    expect(stderr.split('\n').slice(0, 4)).toEqual(['Checks: Types, Lint, Unit tests', '[info] Deploying to staging', '[ok] Check types (1.2s)', '[ok] Check lint (600ms)']);
    expect(stderr).toContain('[ok] Switch staging to 4.2.1 (500ms)');
    expect(stdout + stderr).not.toContain('\x1b');
    expect(code).toBe(0);
  });

  test('without --env it names the option', async () => {
    const {stdout, stderr, code} = await run('deploy', '--no-color');
    expect(stdout).toBe('');
    expect(stderr.trimEnd().split('\n').at(-1)).toBe('[waiting] Environment needs an answer. Run this in a terminal, or pass --env.');
    expect(code).toBe(1);
  });

  test('to production it needs --yes, and does nothing before', async () => {
    const without = await run('deploy', '--env', 'production');
    expect(without.stderr.trimEnd().split('\n').at(-1)).toBe('[waiting] Needs a decision. Run this in a terminal, or pass --yes.');
    expect(without.stderr).not.toContain('[ok]');
    expect(without).toMatchObject({stdout: '', code: 1});
    expect(await run('deploy', '--env', 'production', '--yes')).toMatchObject({stdout: 'https://atlas.example.com\n', code: 0});
  });

  test('a step that fails stops it, and says why', async () => {
    const {stdout, stderr, code} = await run('deploy', '--env', 'staging', '--checks', 'types,browser');
    expect(stdout).toBe('');
    expect(stderr).toContain('[error] Run browser tests (2.1s): checkout.spec.ts: the pay button never came');
    expect(stderr.trimEnd().split('\n').at(-1)).toBe('[error] Nothing was deployed: Staging still runs 4.2.0.');
    expect(stderr).not.toContain('Build');
    expect(code).toBe(1);
  });

  test('an option it does not know', async () => {
    expect(await run('deploy', '--env', 'moon')).toMatchObject({stdout: '', stderr: '[error] --env is staging or production, not "moon"\n', code: 1});
    expect(await run('deploy', '--env', 'staging', '--checks', 'types,taste')).toMatchObject({stdout: '', stderr: '[error] --checks takes types, lint, tests and browser, not "taste"\n', code: 1});
    // A word every object knows, and a variable that isn't set.
    expect(await run('deploy', '--env', 'toString')).toMatchObject({stdout: '', stderr: '[error] --env is staging or production, not "toString"\n', code: 1});
    expect(await run('deploy', '--env', 'staging', '--checks', '')).toMatchObject({stdout: '', stderr: '[error] --checks takes types, lint, tests and browser, not ""\n', code: 1});
  });
});
