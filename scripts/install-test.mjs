// Installs every part into an empty project with the command people use, and compiles it. Then the demo, as npm would get it.
// Needs the internet, for Ink and React.
//   pnpm test:install
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {emptyProject, shadcn} from './empty-project.mjs';
import {buildPages} from './pages.mjs';

const root = join(import.meta.dirname, '..');
const {base, items, project, put, pack, run, env, check} = await emptyProject('install');

/** Runs a command in a real terminal of 100 by 30, with keys some ms after the last ones, or when a text is there. */
async function inTerminal(keys, command, args, cwd = project) {
  const file = join(cwd, 'seen');
  const {stdout} = await run('python3', [join(root, 'tools/run-in-terminal.py'), '100', '30', file, JSON.stringify(keys), command, ...args], {cwd, env: {...env, npm_config_update_notifier: 'false'}});
  return {exit: JSON.parse(stdout).exit, seen: readFileSync(file, 'utf8')};
}

await check(async say => {
  // All themes land in the same file, so one of them stands for the others.
  const wanted = items.filter(({name}) => !name.startsWith('theme-') || name === 'theme-tokyo-night');
  await run('npx', ['--yes', shadcn, 'add', '--yes', ...wanted.map(({name}) => `${base}/r/${name}.json`)]);
  const landed = readdirSync(join(project, 'components/slashui')).filter(file => /\.tsx?$/.test(file)).toSorted();
  const demos = readdirSync(join(project, 'components/slashui/examples')).map(file => file.replace(/\.tsx$/, '')).toSorted();
  say(`${wanted.length} items installed, ${landed.length} files in components/slashui and ${demos.length} examples`);

  put('all.tsx', landed.map((file, i) => `export * as part${i} from './components/slashui/${file.replace(/\.tsx?$/, '.js')}';`).join('\n'));
  put('app.tsx', `import {renderApp} from '@slashtui/core';
import {StreamingTurn} from './components/slashui/streaming-turn.js';
import {theme} from './components/slashui/theme.js';
import {ToolCallTree} from './components/slashui/tool-call-tree.js';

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
  const {parts, guides, files} = buildPages();
  const samplesIn = text => Array.from(text.matchAll(/```tsx\n([^]*?)```/g), ([, code]) => code);
  const samples = [
    ...parts.map(({name, example}) => [`page-${name}`, example.code]),
    ...guides.flatMap(({name, text}) => samplesIn(text).map((code, i) => [`guide-${name}-${i + 1}`, code])),
    ['skill/app', 'export function App() {\n  return null;\n}\n'],
    ['skill/look', samplesIn(files.get('.well-known/agent-skills/slashui/SKILL.md'))[0]],
    ['readme', samplesIn(readFileSync(join(root, 'README.md'), 'utf8'))[0]],
    ['readme-core', samplesIn(readFileSync(join(root, 'packages/core/README.md'), 'utf8'))[0]],
  ];
  for (const [name, code] of samples) put(`${name}.tsx`, code);
  await run('npm', ['install', '--save-dev', '@types/node', '@xterm/headless', '@xterm/addon-unicode11']);

  // The settings the first guide gives
  const {compilerOptions} = JSON.parse(/```json\n([^]*?)```/.exec(files.get('docs/start.md'))[1]);
  const settings = more => ({compilerOptions: {...compilerOptions, rootDir: '.', ...more}, include: ['*.tsx', 'components', 'skill']});
  put('tsconfig.json', settings({outDir: 'out'}));
  put('tsconfig.bundler.json', settings({module: 'esnext', moduleResolution: 'bundler', noEmit: true}));
  const tsc = join(root, 'node_modules/typescript/bin/tsc');
  await Promise.all(['tsconfig.json', 'tsconfig.bundler.json'].map(file => run('node', [tsc, '-p', file])));
  say(`compiles with nodenext and with bundler, and so do ${samples.length - 1} samples from the docs`);

  const {stdout, stderr} = await run('node', ['out/app.js']);
  if (stdout !== 'It **works**.\n' || stderr !== '[ok] Read src/pay.ts (12ms)\n') throw new Error(`Not what a log should get:\n${JSON.stringify({stdout, stderr})}`);
  say('runs: the answer on stdout, the work on stderr');

  // An agent runs them without a keyboard. Each has to end by itself, a few at a time.
  const results = new Map();
  const waiting = [...demos];
  const runDemos = async () => {
    for (let demo = waiting.pop(); demo; demo = waiting.pop()) {
      const {stdout, stderr, code = 0, killed} = await run('node', [`out/components/slashui/examples/${demo}.js`], {timeout: 20_000}).catch(error => error);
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
  const {stdout: facts} = await run('npx', ['--yes', 'tsx', 'components/slashui/examples/key-value-list-demo.tsx']);
  if (!facts.includes('Region: Frankfurt')) throw new Error(`npx tsx should print the facts:\n${facts}`);
  say('npx tsx runs one as it is');

  // What the docs tell a coding agent to do: open the app in a small terminal and read the screen.
  const {stdout: screen} = await run('npx', ['--yes', 'tsx', 'guide-testing-1.tsx']);
  const [, shown] = /```text\n([^]*?)\n```/.exec(files.get('docs/testing.md')) ?? [];
  if (screen.replaceAll(/ +$/gm, '').trimEnd() !== shown) throw new Error(`The page about testing says it prints something else:\n${shown}\nIt prints:\n${screen}`);
  const asked = await run('node', ['out/guide-logs-1.js']).catch(error => error);
  const answered = await run('node', ['out/guide-logs-1.js', '--template', 'site']);
  const says = files.get('docs/logs.md').split('\n').find(line => line.startsWith('[waiting]'));
  if (asked.code !== 1 || !asked.stderr.includes(says) || !answered.stderr.includes('Template: Website')) throw new Error(`Not what the page about logs says:\n${says}\n${asked.stderr}\n${answered.stderr}`);
  // An answer, stopped with Esc in the middle. The app stays, and leaves with the second Ctrl+C.
  const connect = await inTerminal([['❯', 'hello'], ['hello', '\\r'], [250, '\\x1b'], ['Stopped', '\\x03'], [300, '\\x03']], 'node', ['out/guide-connect-1.js']);
  if (connect.exit !== 130 || !connect.seen.includes('Stopped')) throw new Error(`Esc should stop the answer and nothing else:\n${connect.exit}\n${connect.seen}`);
  say('the samples do what the pages say');

  // npx slashtui, in a folder that has nothing else
  put('demo/package.json', {name: 'demo', private: true});
  put('demo/.npmrc', `@slashtui:registry=${base}/npm/\n`);
  const cwd = join(project, 'demo');
  await run('npm', ['install', await pack('packages/demo')], {cwd});
  const {stdout: list} = await run('npx', ['slashtui'], {cwd});
  for (const {name} of parts) if (!list.includes(name)) throw new Error(`The list of the demo has no ${name}:\n${list}`);
  // In a real terminal: Enter, some letters into the first part, back with ctrl+g, one down, and leave.
  const keys = [['AgentTurn', '\\r'], ['ctrl+g', 'hello'], ['hello', '\\x07'], ['try it', '\\x1b[B'], [500, 'q']];
  const {exit, seen} = await inTerminal(keys, 'npx', ['slashtui'], cwd);
  const [before, during, after] = seen.split(/\x1b\[\?1049[hl]/);
  if (exit !== 0 || !during?.includes('hello') || !after?.includes(`npx shadcn@latest add https://slashui.dev/r/${parts[1].name}.json`)) throw new Error(`The demo should open, take keys and leave a command behind:\n${exit}\n${JSON.stringify([before, after])}`);
  say(`npx slashtui prints ${parts.length} parts into a pipe, and opens and closes in a terminal`);
});
