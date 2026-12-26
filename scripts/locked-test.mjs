// Parts behind a key, like a company's own: what someone sees with the right key, with a wrong one and without any.
// The key is made here and means nothing anywhere else. Needs the internet, for Ink and React.
//   pnpm test:locked
import {randomBytes} from 'node:crypto';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {emptyProject, shadcn} from './empty-project.mjs';

const key = randomBytes(24).toString('hex');
const wrongKey = randomBytes(24).toString('hex');
const refused = "This key doesn't open these parts. Check LOCKED_KEY in .env.local.";

const {base, project, put, run, env, check} = await emptyProject('locked', ({url, headers}, response) => {
  if (!url.startsWith('/locked/')) return false;
  response.setHeader('content-type', 'application/json');
  response.statusCode = headers.authorization === `Bearer ${key}` ? 200 : 401;
  response.end(JSON.stringify(response.statusCode === 200 ? panel : {error: 'Unauthorized', message: refused}));
  return true;
});

const panel = {
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: 'panel',
  type: 'registry:item',
  title: 'Panel',
  description: 'A part of someone else, built on a free one.',
  registryDependencies: [`${base}/r/select.json`],
  files: [
    {
      path: 'panel.tsx',
      type: 'registry:file',
      target: 'components/slashtui/panel.tsx',
      content: `import {Select} from './select.js';\n\nexport function Panel() {\n  return <Select label="Room" options={[{value: 'a', label: 'A'}]} />;\n}\n`,
    },
  ],
};

await check(async say => {
  put('components.json', {
    $schema: 'https://ui.shadcn.com/schema.json',
    style: 'new-york',
    rsc: false,
    tsx: true,
    tailwind: {config: '', css: '', baseColor: 'neutral', cssVariables: true},
    aliases: {components: '@/components', utils: '@/lib/utils'},
    registries: {
      '@slashtui': `${base}/r/{name}.json`,
      '@locked': {url: `${base}/locked/{name}.json`, headers: {Authorization: 'Bearer ${LOCKED_KEY}'}},
    },
  });
  put('tsconfig.json', {compilerOptions: {strict: true, target: 'es2023', module: 'nodenext', jsx: 'react-jsx', skipLibCheck: true, noEmit: true}, include: ['components']});
  const {LOCKED_KEY: _, ...without} = env;
  const said = [];
  const add = async LOCKED_KEY => {
    const more = LOCKED_KEY ? {env: {...without, LOCKED_KEY}} : {env: without};
    const {stdout, stderr, code = 0} = await run('npx', ['--yes', shadcn, 'add', '--yes', '@locked/panel'], more).catch(error => error);
    said.push(stdout + stderr);
    return {code, text: stdout + stderr};
  };
  const has = file => existsSync(join(project, 'components/slashtui', file));

  const none = await add();
  if (none.code === 0 || !none.text.includes('LOCKED_KEY') || has('panel.tsx')) throw new Error(`Without a key it has to stop and name the setting:\n${none.text}`);
  say('without a key: nothing is installed, and it names the setting');

  const wrong = await add(wrongKey);
  if (wrong.code === 0 || !wrong.text.includes(refused) || has('panel.tsx')) throw new Error(`With a wrong key it has to stop and say what to do:\n${wrong.text}`);
  say('with a wrong key: nothing is installed, and it says what to do');

  const right = await add(key);
  if (right.code !== 0 || !has('panel.tsx') || !has('select.tsx')) throw new Error(`With the right key it has to install, with the free part it needs:\n${right.text}`);
  await run('node', [join(import.meta.dirname, '../node_modules/typescript/bin/tsc')]);
  say('with the right key: it installs, brings the free part it needs, and compiles');

  const files = readdirSync(project, {recursive: true, withFileTypes: true}).filter(file => file.isFile() && !file.parentPath.includes('node_modules'));
  const texts = [...said, ...files.map(({parentPath, name}) => readFileSync(join(parentPath, name), 'utf8'))];
  if (texts.some(text => text.includes(key) || text.includes(wrongKey))) throw new Error('A key was printed or written somewhere');
  say(`no key in what was printed, and in none of ${files.length} files`);
});
