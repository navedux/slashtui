// Films of the demo and the two example apps, for a post or a page. VHS makes them from the scripts in films/.
//   pnpm film [agent|demo|deploy]
import {spawnSync} from 'node:child_process';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';

const root = join(import.meta.dirname, '..');
const films = readdirSync(join(root, 'films')).filter(file => file.endsWith('.tape') && file !== 'look.tape').map(file => file.slice(0, -5)).toSorted();
const wanted = process.argv.slice(2);
const unknown = wanted.find(name => !films.includes(name));
const run = (command, ...args) => spawnSync(command, args, {cwd: root, stdio: 'inherit'}).status === 0;

function stop(why) {
  console.error(`[error] ${why}`);
  process.exit(1);
}

if (unknown) stop(`There is no film called ${unknown}. There are ${films.join(', ').replace(/, ([^,]*)$/, ' and $1')}.`);
if (spawnSync('vhs', ['--version']).status !== 0) stop('The films are made with VHS, and it is not on this computer. On a Mac: brew install vhs. Anywhere else: https://github.com/charmbracelet/vhs#installation');
if (!run('pnpm', 'build')) stop('The build failed.');
for (const name of wanted.length > 0 ? wanted : films) {
  if (!run('vhs', `films/${name}.tape`)) stop(`VHS could not make films/${name}.mp4.`);
}
