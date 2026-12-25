import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {expect, test} from 'vitest';

test('names the file and line of a long dash, and skips what git ignores', () => {
  const repo = mkdtempSync(join(tmpdir(), 'check-text-'));
  const run = () => spawnSync('node', [join(import.meta.dirname, 'check-text.mjs')], {cwd: repo, encoding: 'utf8'});
  execFileSync('git', ['init', '-q', repo]);
  writeFileSync(join(repo, '.gitignore'), 'ignored.md\n');
  writeFileSync(join(repo, 'ignored.md'), '\u2014\n');
  writeFileSync(join(repo, 'good.md'), 'a-b - c\n');
  expect(run()).toMatchObject({status: 0, stdout: ''});
  writeFileSync(join(repo, 'bad.md'), 'fine\nnot \u2013 fine\n');
  expect(run()).toMatchObject({status: 1, stdout: expect.stringContaining('bad.md:2')});
});
