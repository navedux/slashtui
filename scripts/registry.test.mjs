import {existsSync, mkdtempSync, readdirSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';
import {buildRegistry, writeRegistry} from './registry.mjs';

const root = join(import.meta.dirname, '..');
const {items, index} = buildRegistry();
const byName = new Map(items.map(item => [item.name, item]));
const coreVersion = JSON.parse(readFileSync(join(root, 'packages/core/package.json'), 'utf8')).version;

/** Everything `add <name>` puts in a project. */
function closure(name, found = new Map()) {
  if (found.has(name)) return found;
  const item = byName.get(name);
  found.set(name, item);
  for (const link of item.registryDependencies) closure(/^https:\/\/slashui\.dev\/r\/(.+)\.json$/.exec(link)[1], found);
  return found;
}

test('every file that can be copied has an entry, and every entry a file', () => {
  const sources = ['ui', 'themes', 'blocks'].flatMap(folder => readdirSync(join(root, 'registry', folder)).filter(file => /\.tsx?$/.test(file)));
  expect(items.flatMap(({files}) => files.map(({path}) => path.split('/').at(-1))).toSorted()).toEqual(sources.toSorted());
});

describe.each(items.map(({name}) => name))('%s', name => {
  const item = byName.get(name);

  test('alone, it brings everything its files import', () => {
    const files = [...closure(name).values()].flatMap(({files}) => files);
    const landed = new Set(files.map(({target}) => target));
    for (const {target, content} of files) {
      for (const [, source] of content.matchAll(/from '(\.[^']+)'/g)) {
        // Everything is in one flat folder.
        expect(source, target).toMatch(/^\.\/[a-z-]+\.js$/);
        const base = `components/slashtui/${source.slice(2, -3)}`;
        expect(landed.has(`${base}.tsx`) || landed.has(`${base}.ts`), `${source} in ${target}`).toBe(true);
      }
      for (const [, source] of content.matchAll(/from '([^.'][^']*)'/g)) {
        expect(item.dependencies.some(dependency => dependency.startsWith(`${source}@`)), `${source} in ${target}`).toBe(true);
      }
    }
  });

  test('says the same version everywhere, and which core it needs', () => {
    for (const {content} of item.files) expect(content.split('\n')[0]).toContain(` ${item.meta.version} `);
    expect(item.dependencies).toContain(`@slashtui/core@^${coreVersion}`);
  });

  test('tells an agent what it is, what it takes, and where to read more', () => {
    expect(item.title).toBeTruthy();
    expect(item.description.length).toBeGreaterThan(40);
    expect(item.docs).toContain(`https://slashui.dev/docs/`);
    const props = /export interface \w+Props/.test(item.files[0].content);
    if (props && item.categories[0] !== 'support') expect(item.description).toContain('Props: ');
  });
});

test('the list has every item, without the code', () => {
  expect(index.items.map(({name}) => name)).toEqual(items.map(({name}) => name));
  expect(JSON.stringify(index)).not.toContain('import {');
  expect(index.homepage).toBe('https://slashui.dev');
});

test('it writes one file per item, and links can point at another address', () => {
  const folder = mkdtempSync(join(tmpdir(), 'slashtui-registry-'));
  writeRegistry(folder, {base: 'http://localhost:1234'});
  expect(existsSync(join(folder, 'registry.json'))).toBe(true);
  const box = JSON.parse(readFileSync(join(folder, 'box.json'), 'utf8'));
  expect(box.registryDependencies).toEqual(['http://localhost:1234/r/text.json']);
  expect(box.files[0]).toMatchObject({type: 'registry:file', target: 'components/slashtui/box.tsx'});
});
