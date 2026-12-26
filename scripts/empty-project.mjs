// An empty project next to one small server that has every part, and an npm that only knows core.
import {execFile} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {promisify} from 'node:util';
import {buildRegistry} from './registry.mjs';

export const shadcn = 'shadcn@4.24.1';
const root = join(import.meta.dirname, '..');
const run = promisify(execFile);

/** `answer` may take a request before the parts do. It returns true when it did. */
export async function emptyProject(name, answer = () => false) {
  const work = mkdtempSync(join(tmpdir(), `slashtui-${name}-`));
  const project = join(work, 'empty');

  /** A package the way npm would get it. Returns the file. */
  const pack = async folder => JSON.parse((await run('pnpm', ['pack', '--json', '--pack-destination', work], {cwd: join(root, folder)})).stdout).filename;
  const tarball = readFileSync(await pack('packages/core'));
  const {name: core, version, devDependencies: _, ...rest} = JSON.parse(readFileSync(join(root, 'packages/core/package.json'), 'utf8'));

  const server = createServer((request, response) => {
    const path = decodeURIComponent(request.url);
    const item = items.find(({name: part}) => path === `/r/${part}.json`);
    if (answer(request, response)) return;
    if (item) response.end(JSON.stringify(item));
    else if (path === '/npm/core.tgz') response.end(tarball);
    else if (path === `/npm/${core}`) {
      const dist = {tarball: `${base}/npm/core.tgz`, integrity: `sha512-${createHash('sha512').update(tarball).digest('base64')}`};
      response.end(JSON.stringify({name: core, 'dist-tags': {latest: version}, versions: {[version]: {name: core, version, ...rest, dist}}}));
    } else {
      response.statusCode = 404;
      response.end('{}');
    }
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`;
  const {items} = buildRegistry({base});

  const put = (path, content) => {
    mkdirSync(dirname(join(project, path)), {recursive: true});
    writeFileSync(join(project, path), typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  };
  put('package.json', {name: 'empty', private: true, type: 'module'});
  put('.npmrc', `@slashtui:registry=${base}/npm/\n`);
  put('../no-npmrc', ''); // nobody's own npm settings, and no keys
  const env = {...process.env, npm_config_userconfig: join(work, 'no-npmrc')};
  return {
    base,
    items,
    project,
    put,
    pack,
    run: (command, args, options) => run(command, args, {cwd: project, env, maxBuffer: 1e8, ...options}),
    env,
    /** Runs the checks. When one fails, the project stays where it is. */
    async check(checks) {
      const began = performance.now();
      try {
        await checks(text => console.log(`${((performance.now() - began) / 1000).toFixed(1).padStart(5)}s  ${text}`));
        rmSync(work, {recursive: true});
      } catch (error) {
        console.error(`FAIL  ${error.message}\n${error.stdout ?? ''}\n${error.stderr ?? ''}\nThe project is still there: ${project}`);
        process.exitCode = 1;
      }
      server.close();
    },
  };
}
