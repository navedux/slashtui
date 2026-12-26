// Builds, then runs one of the examples: `pnpm example agent` or `pnpm example deploy`
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

const root = join(import.meta.dirname, '..');
const [name = '', ...rest] = process.argv.slice(2);
const main = join(root, 'examples/dist', name, 'main.js');
// Nothing of the build may end up in a file someone sends the answer to.
const {status} = spawnSync('pnpm', ['build'], {cwd: root, stdio: ['ignore', 'pipe', 'inherit']});
if (status !== 0 || !name || !existsSync(main)) {
  console.error(status === 0 ? 'Which one? pnpm example agent, or pnpm example deploy' : 'The build failed. Run pnpm build to see why.');
  process.exit(1);
}
process.exitCode = spawnSync('node', [main, ...rest], {stdio: 'inherit'}).status ?? 1;
