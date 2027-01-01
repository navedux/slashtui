// Puts the kit, its parts and an emulator into files a browser can run, for the website.
//   node scripts/live.mjs [folder]
import {readFileSync} from 'node:fs';
import {builtinModules, createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const root = join(import.meta.dirname, '..');
const here = join(root, 'apps/docs/live');
const from = file => createRequire(join(root, file));
// The bundler comes with the test runner, so the website needs nothing of its own.
const {rolldown} = await import(pathToFileURL(createRequire(createRequire(from('package.json').resolve('vitest')).resolve('vite')).resolve('rolldown')).href);

const itemsIn = folder => JSON.parse(readFileSync(join(root, `registry/${folder}/registry.json`), 'utf8')).items;
const themeNames = JSON.parse(readFileSync(join(root, 'free-forever.json'), 'utf8')).flatMap(name => (name.startsWith('theme-') ? [name.slice(6)] : []));

/** Each part is a file of its own, so a page only gets those it shows. */
function partsAsCode() {
  const built = path => JSON.stringify(join(root, 'registry/dist', path));
  const entry = ({name, title}, isBlock) =>
    `${JSON.stringify(name)}: async () => ({Demo: (await import(${built(`${isBlock ? 'blocks' : 'examples'}/${name}.js`)})).${isBlock ? title : `${title}Demo`}, fillsWindow: ${name === 'app-shell'}})`;
  return `export {plays} from ${built('examples/plays.js')};
${themeNames.map((name, i) => `import {theme as theme${i}} from ${built(`themes/${name}.js`)};`).join('\n')}
export const themes = [${themeNames.map((_, i) => `theme${i}`).join(', ')}];
export const parts = {${[...itemsIn('blocks').map(item => entry(item, true)), ...itemsIn('ui').map(item => entry(item, false))].join(',\n')}};`;
}

/** What Node has everywhere without an import, and a browser hasn't or has in another form. */
const ofNode = ['process', 'console', 'setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'clearImmediate'];
const instead = {'signal-exit': 'nothing.js', 'react-devtools-core': 'nothing.js', 'patch-console': 'nothing.js'};
const plugin = {
  name: 'slashtui',
  resolveId(id, importer = '') {
    if (id === 'slashtui:parts') return id;
    if (id === 'slashtui:start') return join(root, 'packages/core/dist/src/app/render-app.js');
    if (id === 'slashtui:keys') return join(root, 'packages/core/dist/src/keys/hooks.js');
    if (id === 'slashtui:theme') return join(root, 'packages/core/dist/src/theme/provider.js');
    const bare = id.replace(/^node:/, '');
    if (instead[id]) return join(here, instead[id]);
    if (builtinModules.includes(bare)) return join(here, bare === 'process' ? 'process.js' : 'node.js');
    if (!importer.startsWith(here)) return;
    if (id === '@slashtui/core' || id === 'react') return from('registry/package.json').resolve(id);
    if (id.startsWith('@xterm/')) return from('packages/core/package.json').resolve(id);
  },
  load: id => (id === 'slashtui:parts' ? partsAsCode() : undefined),
};

/** Writes live.js and its pieces into the folder. */
export async function buildLive(folder) {
  const bundle = await rolldown({
    input: join(here, 'live.js'),
    platform: 'neutral',
    resolve: {conditionNames: ['node', 'import', 'default'], mainFields: ['module', 'main']},
    transform: {define: {'process.env.NODE_ENV': '"production"', 'process.env.DEV': '"false"'}, inject: Object.fromEntries(ofNode.map(name => [name, [join(here, 'node.js'), name]]))},
    plugins: [plugin],
    onLog(level, log) {
      if (level === 'warn') throw new Error(log.message);
    },
  });
  const {output} = await bundle.write({dir: folder, format: 'es', minify: true, entryFileNames: 'live.js', chunkFileNames: '[name]-[hash].js'});
  await bundle.close();
  return output.map(({fileName, code}) => ({name: fileName, size: code.length}));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = await buildLive(process.argv[2] ?? join(root, 'apps/docs/dist/live'));
  console.log(`${files.length} files, ${Math.round(files.find(({name}) => name === 'live.js').size / 1000)} KB for live.js`);
}
