// Packs the versions npm doesn't have yet and sends them to its waiting area. Nobody can install them until the owner approves them.
//   node scripts/release.mjs          runs every check, and shows what would go
//   node scripts/release.mjs --send   sends it. Only with the owner's yes
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseArgs} from 'node:util';

const npm = 'npm@11.21.3'; // the one that comes with Node 22 has no waiting area yet
const root = join(import.meta.dirname, '..');
const {values: {send}} = parseArgs({options: {send: {type: 'boolean'}}});
if (send && execFileSync('git', ['status', '--porcelain'], {cwd: root, encoding: 'utf8'})) {
  console.error('[error] Some changes are not committed. What goes to npm has to be in the repository first.');
  process.exit(1);
}

// Core first, because the demo needs it.
const packages = ['packages/core', 'packages/demo'].map(folder => ({folder, ...JSON.parse(readFileSync(join(root, folder, 'package.json'), 'utf8'))}));
const fresh = [];
for (const {folder, name, version} of packages) {
  const answer = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2F')}`);
  if (!answer.ok && answer.status !== 404) throw new Error(`npm answered ${answer.status} for ${name}`);
  if (answer.ok && version in (await answer.json()).versions) console.log(`npm has ${name} ${version} already`);
  else fresh.push({folder, name, version});
}

if (fresh.length > 0) {
  // From an empty folder, so that no file of an older build goes along.
  for (const {folder} of packages) rmSync(join(root, folder, 'dist'), {recursive: true, force: true});
  execFileSync('pnpm', ['verify'], {cwd: root, stdio: 'inherit'});
  const work = mkdtempSync(join(tmpdir(), 'slashtui-release-'));
  for (const {folder} of fresh) {
    const {filename} = JSON.parse(execFileSync('pnpm', ['pack', '--json', '--pack-destination', work], {cwd: join(root, folder), encoding: 'utf8'}));
    execFileSync('npx', ['--yes', npm, 'stage', 'publish', filename, ...(send ? [] : ['--dry-run'])], {cwd: work, stdio: 'inherit'});
  }
  const names = fresh.map(({name, version}) => `${name} ${version}`).join(', then ');
  console.log(send ? `\nWaiting on npmjs.com under Staged Packages. Look inside, and approve ${names}.` : `\nNothing was sent. With --send it would be ${names}.`);
}
