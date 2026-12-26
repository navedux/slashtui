import {existsSync, mkdtempSync, readdirSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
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
  const sources = ['ui', 'themes', 'blocks', 'examples'].flatMap(folder => readdirSync(join(root, 'registry', folder)).filter(file => /\.tsx?$/.test(file) && !['plays.ts', 'options.ts'].includes(file)));
  expect(items.flatMap(({files}) => files.map(({path}) => path.split('/').at(-1))).toSorted()).toEqual(sources.toSorted());
});

describe.each(items.map(({name}) => name))('%s', name => {
  const item = byName.get(name);

  test('alone, it brings everything its files import', () => {
    const files = [...closure(name).values()].flatMap(({files}) => files);
    const landed = new Set(files.map(({target}) => target));
    for (const {target, content} of files) {
      for (const [, source] of content.matchAll(/from '(\.[^']+)'/g)) {
        // Everything is in one flat folder, and the examples are in one inside it.
        expect(source, target).toMatch(target.includes('/examples/') ? /^\.\.\/[a-z-]+\.js$/ : /^\.\/[a-z-]+\.js$/);
        const base = join(dirname(target), source.slice(0, -3));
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
    // The command prints one of these for every file it brings, so it's one short line each.
    expect(item.docs).toMatch(/^How to use \S+( \S+)*: https:\/\/slashui\.dev\/docs\/[a-z-]+\.md$|^Run \S+ with: npx tsx \S+ \(or src\/components\/…\)$/);
    expect(item.docs.length).toBeLessThan(115);
    if (item.categories[0] === 'examples') return;
    const props = /export interface \w+Props/.test(item.files[0].content);
    if (props && item.categories[0] !== 'support') expect(item.description).toContain('Props: ');
  });
});

test('what has to be passed is always named', () => {
  const says = name => byName.get(name).description;
  for (const name of ['select', 'multi-select', 'searchable-select']) expect(says(name)).toMatch(/Props: [^;]*\boptions\b[^;]* \(required\);/);
  expect(says('tabs')).toContain('Props: tabs (required); activeId, onChange.');
  expect(says('toast')).toContain('Props: message (required);');
});

describe('an example', () => {
  const demos = items.filter(({categories}) => categories[0] === 'examples');
  const parts = items.filter(({files: [{path}]}) => path.startsWith('registry/ui/'));

  test('is there for every part, and the part says so', () => {
    expect(demos.map(({name}) => name)).toEqual(parts.map(({name}) => `${name}-demo`));
    for (const {name, description} of parts) expect(description.endsWith(` Demo: ${name}-demo.`), name).toBe(true);
    // Agents see only the first lines of a list, so the parts come first.
    const isDemo = items.map(({categories}) => categories[0] === 'examples');
    expect(isDemo.lastIndexOf(false)).toBeLessThan(isDemo.indexOf(true));
  });

  test('runs as it is, and says with which command', () => {
    for (const {name, title, files: [file, ...more], docs, description} of demos) {
      expect(more).toEqual([]);
      expect(file.target).toBe(`components/slashtui/examples/${name}.tsx`);
      expect(docs, name).toContain(`npx tsx ${file.target}`);
      expect(description.length, name).toBeGreaterThan(40);
      expect(file.content.trimEnd().split('\n').at(-1), name).toMatch(new RegExp(`^(renderApp|await print)\\(<${title} />(, \\{fullScreen: true\\})?\\);$`));
      expect(file.content.match(/from '@slashtui\/core'/g), name).toHaveLength(1);
    }
    const code = name => byName.get(name).files[0].content;
    expect(code('select-demo')).toContain('renderApp(<SelectDemo />);');
    // Nothing happens in this one, so it's shown once.
    expect(code('diff-view-demo')).toContain('await print(<DiffViewDemo />);');
    expect(code('app-shell-demo')).toContain('renderApp(<AppShellDemo />, {fullScreen: true});');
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
