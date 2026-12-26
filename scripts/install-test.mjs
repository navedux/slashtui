// Installs every part into an empty project with the command people use, and compiles it. Needs the internet, for Ink and React.
//   pnpm test:install
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {buildPages} from './pages.mjs';
import {buildRegistry} from './registry.mjs';

const shadcn = 'shadcn@4.24.1';
const root = join(import.meta.dirname, '..');
const work = mkdtempSync(join(tmpdir(), 'slashtui-install-'));
const project = join(work, 'empty');
const run = promisify(execFile);
const began = performance.now();
const say = text => console.log(`${((performance.now() - began) / 1000).toFixed(1).padStart(5)}s  ${text}`);

// Core, packed the way npm would get it
await run('pnpm', ['pack', '--pack-destination', work], {cwd: join(root, 'packages/core')});
const tarball = readFileSync(join(work, readdirSync(work).find(file => file.endsWith('.tgz'))));
const manifest = JSON.parse(readFileSync(join(root, 'packages/core/package.json'), 'utf8'));

// One small server for both: the parts, and an npm that only knows core
const server = createServer(({url}, response) => {
  const path = decodeURIComponent(url);
  const item = items.find(({name}) => path === `/r/${name}.json`);
  if (item) response.end(JSON.stringify(item));
  else if (path === '/npm/core.tgz') response.end(tarball);
  else if (path === '/npm/@slashtui/core') {
    const dist = {tarball: `${base}/npm/core.tgz`, integrity: `sha512-${createHash('sha512').update(tarball).digest('base64')}`};
    const {name, version, devDependencies: _, ...rest} = manifest;
    response.end(JSON.stringify({name, 'dist-tags': {latest: version}, versions: {[version]: {name, version, ...rest, dist}}}));
  } else {
    response.statusCode = 404;
    response.end('{}');
  }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = `http://127.0.0.1:${server.address().port}`;
const {items} = buildRegistry({base});

let failed = false;
try {
  mkdirSync(project);
  const put = (name, content) => writeFileSync(join(project, name), typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  put('package.json', {name: 'empty', private: true, type: 'module'});
  put('.npmrc', `@slashtui:registry=${base}/npm/\n`);
  put('../no-npmrc', ''); // nobody's own npm settings, and no keys
  const env = {...process.env, npm_config_userconfig: join(work, 'no-npmrc')};

  // All themes land in the same file, so one of them stands for the others.
  const wanted = items.filter(({name}) => !name.startsWith('theme-') || name === 'theme-tokyo-night');
  await run('npx', ['--yes', shadcn, 'add', '--yes', ...wanted.map(({name}) => `${base}/r/${name}.json`)], {cwd: project, env, maxBuffer: 1e8});
  const landed = readdirSync(join(project, 'components/slashtui')).filter(file => /\.tsx?$/.test(file)).toSorted();
  const demos = readdirSync(join(project, 'components/slashtui/examples')).map(file => file.replace(/\.tsx$/, '')).toSorted();
  say(`${wanted.length} items installed, ${landed.length} files in components/slashtui and ${demos.length} examples`);

  put('all.tsx', landed.map((file, i) => `export * as part${i} from './components/slashtui/${file.replace(/\.tsx?$/, '.js')}';`).join('\n'));
  put('app.tsx', `import {renderApp} from '@slashtui/core';
import {StreamingTurn} from './components/slashtui/streaming-turn.js';
import {theme} from './components/slashtui/theme.js';
import {ToolCallTree} from './components/slashtui/tool-call-tree.js';

const app = renderApp(
  <>
    <ToolCallTree calls={[{id: '1', name: 'Read', summary: 'src/pay.ts', status: 'success', durationMs: 12}]} />
    <StreamingTurn role="assistant" content="It **works**." status="done" />
  </>,
  {theme},
);
setTimeout(() => app.unmount(), 100);
`);
  // Everything the docs show, where a reader would paste it
  const {parts, files} = buildPages();
  const samplesIn = text => Array.from(text.matchAll(/```tsx\n([^]*?)```/g), ([, code]) => code);
  for (const {name, example} of parts) put(`page-${name}.tsx`, example.code);
  let samples = parts.length;
  for (const name of ['start', 'connect', 'coding-agents', 'keys', 'logs', 'themes', 'testing']) {
    for (const [i, code] of samplesIn(files.get(`docs/${name}.md`)).entries()) {
      put(`guide-${name}-${i + 1}.tsx`, code);
      samples++;
    }
  }
  mkdirSync(join(project, 'skill'));
  put('skill/app.tsx', 'export function App() {\n  return null;\n}\n');
  put('skill/look.tsx', samplesIn(files.get('.well-known/agent-skills/slashtui/SKILL.md'))[0]);
  await run('npm', ['install', '--save-dev', '@types/node', '@xterm/headless', '@xterm/addon-unicode11'], {cwd: project, env});

  // The settings the first guide gives
  const {compilerOptions} = JSON.parse(/```json\n([^]*?)```/.exec(files.get('docs/start.md'))[1]);
  const settings = (module, more) => ({
    compilerOptions: {...compilerOptions, rootDir: '.', ...module, ...more},
    include: ['*.tsx', 'components', 'skill'],
  });
  put('tsconfig.json', settings({}, {outDir: 'out'}));
  put('tsconfig.bundler.json', settings({module: 'esnext', moduleResolution: 'bundler'}, {noEmit: true}));
  const tsc = join(root, 'node_modules/typescript/bin/tsc');
  await Promise.all(['tsconfig.json', 'tsconfig.bundler.json'].map(file => run('node', [tsc, '-p', file], {cwd: project})));
  say(`compiles with nodenext and with bundler, and so do ${samples + 1} samples from the docs`);

  const {stdout, stderr} = await run('node', ['out/app.js'], {cwd: project});
  if (stdout !== 'It **works**.\n' || stderr !== '[ok] Read src/pay.ts (12ms)\n') throw new Error(`Not what a log should get:\n${JSON.stringify({stdout, stderr})}`);
  say('runs: the answer on stdout, the work on stderr');

  // An agent runs them without a keyboard. Each has to end by itself, a few at a time.
  const results = new Map();
  const waiting = [...demos];
  const runDemos = async () => {
    for (let demo = waiting.pop(); demo; demo = waiting.pop()) {
      const {stdout, stderr, code = 0, killed} = await run('node', [`out/components/slashtui/examples/${demo}.js`], {cwd: project, timeout: 20_000}).catch(error => error);
      if (killed || ![0, 1].includes(code)) throw new Error(`${demo} ended with ${killed ? 'nothing, it was stopped after 20 seconds' : code}:\n${stderr}`);
      results.set(demo, {stdout, stderr, code});
    }
  };
  await Promise.all(Array.from({length: 6}, runDemos));
  const table = results.get('table-demo');
  if (table.code !== 0 || !/^atlas-api +live +128,403/m.test(table.stdout)) throw new Error(`The table has to be on stdout:\n${JSON.stringify(table)}`);
  const select = results.get('select-demo');
  if (select.code !== 1 || select.stdout !== '' || !select.stderr.includes('--template')) throw new Error(`Nobody could answer, and it has to say which option does:\n${JSON.stringify(select)}`);
  say(`all ${demos.length} examples end by themselves in a log`);

  // The command each of them says it can be run with
  const {stdout: facts} = await run('npx', ['--yes', 'tsx', 'components/slashtui/examples/key-value-list-demo.tsx'], {cwd: project, env});
  if (!facts.includes('Region: Frankfurt')) throw new Error(`npx tsx should print the facts:\n${facts}`);
  say('npx tsx runs one as it is');

  // What the docs tell a coding agent to do: open the app in a small terminal and read the screen.
  const {stdout: screen} = await run('npx', ['--yes', 'tsx', 'guide-testing-1.tsx'], {cwd: project, env});
  if (!/Template/.test(screen) || !/❯ Website/.test(screen)) throw new Error(`An agent should see the screen:\n${screen}`);
  const asked = await run('node', ['out/guide-logs-1.js'], {cwd: project}).catch(error => error);
  const answered = await run('node', ['out/guide-logs-1.js', '--template', 'site'], {cwd: project});
  const says = files.get('docs/logs.md').split('\n').find(line => line.startsWith('[waiting]'));
  if (asked.code !== 1 || !asked.stderr.includes(says) || !answered.stderr.includes('Template: Website')) throw new Error(`Not what the page about logs says:\n${says}\n${asked.stderr}\n${answered.stderr}`);
  say('the samples do what the pages say');
} catch (error) {
  failed = true;
  console.error(`FAIL  ${error.message}\n${error.stdout ?? ''}\n${error.stderr ?? ''}\nThe project is still there: ${project}`);
}
server.close();
if (!failed) rmSync(work, {recursive: true});
process.exitCode = failed ? 1 : 0;
