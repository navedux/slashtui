import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';

const root = join(import.meta.dirname, '..');
const read = path => readFileSync(join(root, path), 'utf8');
const workflows = existsSync(join(root, '.github/workflows')) ? readdirSync(join(root, '.github/workflows')).map(file => `.github/workflows/${file}`) : [];

// Macs and GitHub's machines have Ruby, and it can read YAML. We need no library for two files.
const hasRuby = spawnSync('ruby', ['--version']).status === 0;
if (!hasRuby) console.warn('Skipped: reading the workflows. It needs ruby.');
const parse = path => JSON.parse(execFileSync('ruby', ['-ryaml', '-rjson', '-e', 'puts JSON.generate(YAML.load(STDIN.read))'], {input: read(path), encoding: 'utf8'}));

test('there are checks, and a release', () => {
  expect(workflows).toEqual(['.github/workflows/check.yml', '.github/workflows/release.yml']);
});

// The website and the scripts are checked on the owner's computer, before anything is pushed.
test.skipIf(!hasRuby).each([
  ['packages/core/src/index.ts', true],
  ['registry/ui/select.tsx', true],
  ['examples/streaming/app.tsx', true],
  ['pnpm-lock.yaml', true],
  ['apps/docs/site/style.css', false],
  ['scripts/site.mjs', false],
  ['README.md', false],
])('GitHub checks a push that changes %s: %s', (file, isChecked) => {
  const {push} = parse('.github/workflows/check.yml').true; // YAML's own idea of the word "on"
  expect(push.branches).toEqual(['main']); // the same commit on two branches is checked once
  for (const path of push.paths) expect(existsSync(join(root, path.replace('/**', ''))), path).toBe(true);
  expect(push.paths.some(path => (path.endsWith('/**') ? file.startsWith(path.slice(0, -2)) : file === path))).toBe(isChecked);
});

test.skipIf(!hasRuby)('GitHub always checks what other people send, and stops the checks of an older push', () => {
  const {true: on, concurrency} = parse('.github/workflows/check.yml');
  expect(Object.keys(on)).toEqual(['push', 'pull_request', 'workflow_dispatch', 'workflow_call']);
  expect(on.pull_request).toBeNull(); // no filter
  expect(concurrency['cancel-in-progress']).toBe(true);
});

describe.each(workflows)('%s', path => {
  const text = read(path);

  test('takes every action at one exact commit', () => {
    const uses = Array.from(text.matchAll(/uses: (.+)/g), ([, what]) => what);
    expect(uses).not.toHaveLength(0);
    for (const what of uses) expect(what).toMatch(/^(?:\.\/\.github\/workflows\/[a-z]+\.yml|[\w-]+\/[\w-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+)$/);
  });

  test('runs commands that exist', () => {
    const {scripts} = JSON.parse(read('package.json'));
    for (const [, script] of text.matchAll(/pnpm ([a-z:]+)/g)) if (script !== 'install') expect(scripts).toHaveProperty([script]);
    for (const [, file] of text.matchAll(/node (scripts\/\S+)/g)) expect(existsSync(join(root, file)), file).toBe(true);
  });

  test.skipIf(!hasRuby)('is valid, and may only read by itself', () => {
    const {jobs, permissions} = parse(path);
    expect(permissions).toEqual({contents: 'read'});
    expect(Object.keys(jobs)).not.toHaveLength(0);
  });
});

describe('a release', () => {
  test('can only reach the waiting area, and has no key', () => {
    for (const path of [...workflows, 'scripts/release.mjs']) {
      expect(read(path), path).not.toMatch(/\b(?:npm|pnpm|yarn) publish|NODE_AUTH_TOKEN|NPM_TOKEN|secrets\./);
    }
    expect(read('scripts/release.mjs')).toContain("'stage', 'publish'");
  });

  test('sends nothing that is not committed', () => {
    // This one has a git, and no pnpm and no npx. So whatever happens, nothing can leave this computer.
    const bin = mkdtempSync(join(tmpdir(), 'slashtui-git-'));
    writeFileSync(join(bin, 'git'), '#!/bin/sh\necho " M README.md"\n', {mode: 0o755});
    const {status, stderr} = spawnSync(process.execPath, [join(root, 'scripts/release.mjs'), '--send'], {env: {PATH: bin, HOME: bin}, encoding: 'utf8'});
    expect(stderr).toBe('[error] Some changes are not committed. What goes to npm has to be in the repository first.\n');
    expect(status).toBe(1);
  });

  test('runs every check before it packs, also when it starts on the owner\'s computer', () => {
    expect(read('scripts/release.mjs')).toMatch(/'verify'[^]*'pack'/);
  });

  test.skipIf(!hasRuby)('waits for every check, starts by hand, and only from main', () => {
    const {jobs, ...rest} = parse('.github/workflows/release.yml');
    expect(rest.true).toBe('workflow_dispatch'); // YAML's own idea of the word "on"
    expect(jobs.check.uses).toBe('./.github/workflows/check.yml');
    expect(jobs.stage).toMatchObject({needs: 'check', if: "github.ref == 'refs/heads/main'", permissions: {contents: 'read', 'id-token': 'write'}});
    expect(JSON.stringify(jobs).match(/id-token/g)).toHaveLength(1);
  });

  test.each(['packages/core', 'packages/demo'])('%s says where it comes from, and is open to everyone', folder => {
    expect(JSON.parse(read(`${folder}/package.json`))).toMatchObject({
      license: 'MIT',
      homepage: 'https://slashui.dev',
      // npm compares this with the repository that sends the package
      repository: {type: 'git', url: 'git+https://github.com/navedux/slashtui.git', directory: folder},
      publishConfig: {access: 'public'},
    });
  });
});
