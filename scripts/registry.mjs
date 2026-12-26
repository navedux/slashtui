// Turns registry/ into the files that `npx shadcn@latest add` reads. Versions, imports and props come from the source.
//   node scripts/registry.mjs <folder>
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {plays} from '../registry/examples/plays.ts';
import {aliasesIn, defaultsIn, interfacesIn, propsOf} from './props.mjs';

const root = join(import.meta.dirname, '..');
export const site = 'https://slashui.dev';
const read = path => readFileSync(join(root, path), 'utf8');
const json = path => JSON.parse(read(path));

const folders = ['ui', 'blocks', 'themes'];
/** Everything core and the parts have a name for. A part can take props over from core. One that is exported wins from one that isn't. */
function namesIn(find) {
  const found = new Map();
  for (const folder of ['packages/core/src', 'registry/ui', 'registry/blocks']) {
    for (const file of readdirSync(join(root, folder), {recursive: true}).filter(name => /\.tsx?$/.test(name))) {
      const source = read(join(folder, file));
      for (const [name, value] of find(source)) {
        const isExported = new RegExp(`^export (interface|type) ${name}\\b`, 'm').test(source);
        const other = found.get(name);
        if (other?.isExported && !isExported) continue;
        found.set(name, {...value, isExported, isTwice: other?.isExported === isExported});
      }
    }
  }
  return found;
}
export const aliases = namesIn(aliasesIn);
export const interfaces = namesIn(interfacesIn);
for (const [name, {defaults}] of namesIn(source => [...defaultsIn(source)].map(([props, defaults]) => [props, {defaults}]))) {
  if (interfaces.has(name)) interfaces.get(name).defaults = defaults;
}

/** Which files an item copies, and where they land. */
function filesOf(folder, name) {
  if (folder === 'themes') return [{path: `registry/themes/${name.replace(/^theme-/, '')}.ts`, target: 'components/slashtui/theme.ts'}];
  const isOwn = file => file.replace(/\.tsx?$/, '') === name || (folder === 'blocks' && file.startsWith(`${name}-`));
  return readdirSync(join(root, 'registry', folder))
    .filter(file => /\.tsx?$/.test(file) && isOwn(file))
    .toSorted((a, b) => a.length - b.length)
    .map(file => ({path: `registry/${folder}/${file}`, target: `components/slashtui/${file}`}));
}

function describe({title, description, categories}) {
  const found = categories[0] === 'support' || !interfaces.has(`${title}Props`) ? undefined : propsOf(`${title}Props`, interfaces);
  if (!found) return description;
  const names = required => found.props.filter(prop => prop.required === required).map(({name}) => name).join(', ');
  const parts = [names(true) && `${names(true)} (required)`, names(false), found.ink && `everything Ink's ${found.ink} takes`].filter(Boolean);
  return `${description} Props: ${parts.join('; ')}.`;
}

/** An example in registry/examples only says what's on screen. Here it gets its imports and the line that starts it. */
export function runnable(name, title) {
  const source = read(`registry/examples/${name}.tsx`);
  // One that does nothing by itself and takes no keys is shown once.
  const [start, call] = plays[name] ? ['renderApp', 'renderApp'] : ['print', 'await print'];
  const code = source.replaceAll("from '../ui/", "from '../");
  const withStart = /^import \{.*\} from '@slashtui\/core';$/m.test(code)
    ? code.replace(/^import \{(.*)\} from '@slashtui\/core';$/m, (_, names) => `import {${[start, ...names.split(', ')].toSorted(byName).join(', ')}} from '@slashtui/core';`)
    : code.replace('\n', `\nimport {${start}} from '@slashtui/core';\n`);
  return `${withStart}\n${call}(<${title}Demo />${source.includes('<AppShell') ? ', {fullScreen: true}' : ''});\n`;
}
const plain = name => name.replace('type ', '').toLowerCase();
const byName = (a, b) => Number(a.startsWith('type ')) - Number(b.startsWith('type ')) || plain(a).localeCompare(plain(b));

export function buildRegistry({base = site} = {}) {
  const core = json('packages/core/package.json');
  const {devDependencies: tools} = json('package.json');
  const peers = ['ink', 'react'].map(name => `${name}@${core.peerDependencies[name]}`);

  const toItem = ({name, title, description, categories, files, page = name, docs, meta}) => {
    const own = new Set(files.map(({target}) => target.split('/').at(-1).replace(/\.tsx?$/, '')));
    const others = new Set(files.flatMap(({content}) => Array.from(content.matchAll(/from '\.\.?\/([a-z-]+)\.js'/g), ([, other]) => other)));
    return {
      name,
      type: 'registry:item',
      title,
      description,
      categories,
      dependencies: [`@slashtui/core@^${core.version}`, ...peers],
      devDependencies: [`@types/react@${tools['@types/react']}`],
      registryDependencies: [...others].filter(other => !own.has(other)).toSorted().map(other => `${base}/r/${other}.json`),
      files: files.map(file => ({...file, type: 'registry:file'})),
      docs: `${docs ? `${docs} ` : ''}Read ${site}/docs/${page}.md before you use it.${docs ? '' : ' Start your app with renderApp() from @slashtui/core.'} The copied files are yours to change.`,
      meta: {version: /^\/\/ slashtui .*?(\d+\.\d+\.\d+) /.exec(files[0].content)[1], ...meta},
    };
  };

  const listed = folder => json(`registry/${folder}/registry.json`).items;
  const parts = folders.flatMap(folder =>
    listed(folder).map(item =>
      toItem({
        ...item,
        description: describe(item) + (folder === 'ui' ? ` Demo: ${item.name}-demo.` : ''),
        files: filesOf(folder, item.name).map(({path, target}) => ({path, content: read(path).replaceAll("from '../ui/", "from './"), target})), // one flat folder in the project
        page: folder === 'themes' ? 'themes' : item.name,
      }),
    ),
  );
  // After the parts, because an agent reads a list from the top.
  const demos = listed('ui').map(({name, title}) => {
    const target = `components/slashtui/examples/${name}-demo.tsx`;
    return toItem({
      name: `${name}-demo`,
      title: `${title}Demo`,
      description: `${title} in a small app that runs as it is, to try it or to start from.`,
      categories: ['examples'],
      files: [{path: `registry/examples/${name}.tsx`, content: runnable(name, title), target}],
      page: name,
      docs: `Run it with: npx tsx ${target}`,
    });
  });
  const items = [...parts, ...demos];
  const index = {
    $schema: 'https://ui.shadcn.com/schema/registry.json',
    name: 'slashtui',
    homepage: site,
    items: items.map(({files, ...item}) => ({...item, files: files.map(({path, type, target}) => ({path, type, target}))})),
  };
  return {items, index};
}

export function writeRegistry(folder, options) {
  const {items, index} = buildRegistry(options);
  mkdirSync(folder, {recursive: true});
  const write = (name, value) => writeFileSync(join(folder, `${name}.json`), `${JSON.stringify(value, null, 2)}\n`);
  write('registry', index);
  for (const item of items) write(item.name, {$schema: 'https://ui.shadcn.com/schema/registry-item.json', ...item});
  return items;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2] ?? 'dist/r';
  console.log(`${writeRegistry(folder).length} items in ${folder}`);
}
