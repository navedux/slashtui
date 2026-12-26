import {execFile} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {promisify} from 'node:util';
import {describe, expect, test} from 'vitest';
import {buildPages} from './pages.mjs';
import {buildRegistry} from './registry.mjs';

const root = join(import.meta.dirname, '..');
const read = path => readFileSync(join(root, path), 'utf8');
const {parts, guides, files} = buildPages();
const items = new Set(buildRegistry().items.map(({name}) => name));
const {scripts} = JSON.parse(read('package.json'));
const documents = ['README.md', 'CONTRIBUTING.md', 'AGENTS.md', 'COMPATIBILITY.md', 'CHANGELOG.md', 'packages/core/README.md', 'packages/demo/README.md'];

describe.each(documents)('%s', path => {
  const text = read(path);

  test('every link goes somewhere', () => {
    const links = Array.from(text.matchAll(/\]\(([^)\s]+)\)|(?:src|srcset|href)="([^"]+)"/g), ([, one, other]) => one ?? other);
    for (const link of links) {
      if (link.startsWith('https://slashui.dev')) continue;
      if (/^https?:/.test(link)) expect(link).toMatch(/^https:\/\/(?:github\.com|ui\.shadcn\.com|www\.npmjs\.com)\//);
      else expect(existsSync(join(root, dirname(path), link.split('#')[0])), link).toBe(true);
    }
    for (const [address, place] of text.matchAll(/https:\/\/slashui\.dev\/?([^\s)"'`<]*)/g)) {
      const name = place.replace(/[.,:]$/, '');
      const isPage = [...parts, ...guides].some(page => name === `docs/${page.name}`);
      const isItem = items.has(/^r\/(.+)\.json$/.exec(name)?.[1]);
      expect(name === '' || isPage || isItem || files.has(name) || /^readme-(?:dark|light)\.svg$/.test(name), address).toBe(true);
    }
  });

  test('every command is there', () => {
    const commands = Array.from(text.matchAll(/`([^`\n]+)`|^([a-z][^\n]*)$/gm), ([, inline, line]) => inline ?? line);
    for (const command of commands) {
      const [, script] = /^pnpm (?:run )?([a-z:]+)/.exec(command) ?? [];
      if (script && !['install', 'vitest'].includes(script)) expect(scripts, command).toHaveProperty([script]);
      const [, file] = /^node (\S+)/.exec(command) ?? [];
      if (file) expect(existsSync(join(root, file)), command).toBe(true);
      const [, part] = /^(?:npx slashtui|pnpm demo|pnpm clips) ([a-z-]+)$/.exec(command) ?? [];
      if (part) expect(parts.map(({name}) => name), command).toContain(part);
      const [, film] = /^pnpm film ([a-z]+)/.exec(command) ?? [];
      if (film) expect(existsSync(join(root, `films/${film}.tape`)), command).toBe(true);
      const [, group] = /^pnpm shots ([a-z-]+)/.exec(command) ?? [];
      if (group) expect(existsSync(join(root, `registry/states/${group}.tsx`)), command).toBe(true);
    }
  });

  test('every folder and file it names is there', () => {
    for (const [, place] of text.matchAll(/`((?:registry|packages|examples|apps|scripts|tools|films)\/[^`\s]*)`/g)) expect(existsSync(join(root, place.replace('<name>', 'select'))), place).toBe(true);
  });

  test('calls it slashui, and slashtui only where npm, a setting or an address has it', () => {
    const rest = text.replaceAll(/npx slashtui|npm\S* slashtui|`slashtui`|@slashtui\b|SLASHTUI_\w+|(?:github\.com|npmjs\.com)\S*slashtui\S*/g, '');
    expect(rest).not.toMatch(/slashtui/i);
  });

  test('says nothing that belongs elsewhere', () => {
    expect(text).not.toMatch(/\bPro\b|\bpric(?:e|ing)|PLAN|PROGRESS\.md|build spec/);
  });
});

describe('the README', () => {
  const text = read('README.md');

  test('starts with what someone can try', () => {
    expect(/```sh\n([^]*?)```/.exec(text)[1]).toBe('npx slashtui\n');
    expect(text.indexOf('npx slashtui')).toBeLessThan(400);
  });

  test('has every part, in its group', () => {
    const rows = new Map(Array.from(text.matchAll(/^\| ([^|]+) \| (.+) \|$/gm), ([, group, names]) => [group, names]));
    for (const [group, some] of Map.groupBy(parts, part => part.group)) {
      expect(rows.get(group)).toBe(some.map(({name, title}) => `[${title}](https://slashui.dev/docs/${name})`).join(', '));
    }
    expect(text).toContain(`${parts.length} parts`);
  });

  test('names the command, so nobody looks for one that is called like the kit', () => {
    expect(text).toContain('`slashtui`, with a t');
  });
});

test('the pictures in the README show what the agent screen looks like today', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'slashtui-picture-'));
  await promisify(execFile)('node', [join(root, 'scripts/readme-picture.mjs'), '--out', folder]);
  for (const name of ['readme-dark.svg', 'readme-light.svg']) {
    expect(read(`apps/docs/site/${name}`), 'Run pnpm picture, and look at it before you commit').toBe(readFileSync(join(folder, name), 'utf8'));
  }
}, 60_000);
