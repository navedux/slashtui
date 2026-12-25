// Turns registry/ into the files that `npx shadcn@latest add` reads. Versions, imports and props come from the source.
//   node scripts/registry.mjs <folder>
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {interfacesIn, propsOf} from './props.mjs';

const root = join(import.meta.dirname, '..');
const site = 'https://slashui.dev';
const read = path => readFileSync(join(root, path), 'utf8');
const json = path => JSON.parse(read(path));

const folders = ['ui', 'blocks', 'themes'];
/** Every interface of core and of the parts, because a part can take props over from core. */
const interfaces = new Map(
  ['packages/core/src', 'registry/ui', 'registry/blocks'].flatMap(folder =>
    readdirSync(join(root, folder), {recursive: true})
      .filter(file => /\.tsx?$/.test(file))
      .flatMap(file => [...interfacesIn(read(join(folder, file)))]),
  ),
);

/** Which files an item copies, and where they land. */
function filesOf(folder, name) {
  if (folder === 'themes') return [{path: `registry/themes/${name.replace(/^theme-/, '')}.ts`, target: 'components/slashtui/theme.ts'}];
  const isOwn = file => file.replace(/\.tsx?$/, '') === name || (folder === 'blocks' && file.startsWith(`${name}-`));
  return readdirSync(join(root, 'registry', folder))
    .filter(file => /\.tsx?$/.test(file) && isOwn(file))
    .toSorted((a, b) => a.length - b.length)
    .map(file => ({path: `registry/${folder}/${file}`, target: `components/slashtui/${file}`}));
}

export function propsFor({name, title}) {
  return interfaces.has(`${title}Props`) ? {name, ...propsOf(`${title}Props`, interfaces)} : undefined;
}

function describe({title, description, categories}) {
  const found = categories[0] === 'support' || !interfaces.has(`${title}Props`) ? undefined : propsOf(`${title}Props`, interfaces);
  if (!found) return description;
  const names = required => found.props.filter(prop => prop.required === required).map(({name}) => name).join(', ');
  const parts = [names(true) && `${names(true)} (required)`, names(false), found.ink && `everything Ink's ${found.ink} takes`].filter(Boolean);
  return `${description} Props: ${parts.join('; ')}.`;
}

export function buildRegistry({base = site} = {}) {
  const core = json('packages/core/package.json');
  const {devDependencies: tools} = json('package.json');
  const peers = ['ink', 'react'].map(name => `${name}@${core.peerDependencies[name]}`);

  const items = folders.flatMap(folder =>
    json(`registry/${folder}/registry.json`).items.map(item => {
      const files = filesOf(folder, item.name).map(({path, target}) => ({
        path,
        content: read(path).replaceAll("from '../ui/", "from './"), // one flat folder in the project
        type: 'registry:file',
        target,
      }));
      const own = new Set(files.map(({target}) => target.split('/').at(-1).replace(/\.tsx?$/, '')));
      const others = new Set(files.flatMap(({content}) => Array.from(content.matchAll(/from '\.\/([a-z-]+)\.js'/g), ([, name]) => name)));
      const page = folder === 'themes' ? 'themes' : item.name;
      return {
        name: item.name,
        type: 'registry:item',
        title: item.title,
        description: describe(item),
        categories: item.categories,
        dependencies: [`@slashtui/core@^${core.version}`, ...peers],
        devDependencies: [`@types/react@${tools['@types/react']}`],
        registryDependencies: [...others].filter(name => !own.has(name)).toSorted().map(name => `${base}/r/${name}.json`),
        files,
        docs: `Read ${site}/docs/${page}.md before you use it. Start your app with renderApp() from @slashtui/core. The copied files are yours to change.`,
        meta: {version: /^\/\/ slashtui .*?(\d+\.\d+\.\d+) /.exec(files[0].content)[1], ...item.meta},
      };
    }),
  );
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
