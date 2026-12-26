// Everything that can be checked today, side by side. A new check joins the list in the phase that creates it.
import {exec} from 'node:child_process';
import {readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';

const run = (name, command) =>
  new Promise(done => {
    const began = performance.now();
    exec(command, {maxBuffer: 1e8}, (error, out, err) => {
      done({name, ok: !error, seconds: (performance.now() - began) / 1000, output: out + err});
    });
  });

// Some tests run the built app, so the build comes first.
const build = await run('types and build', 'pnpm build');
const results = [build];
if (build.ok) {
  results.push(
    ...(await Promise.all([
      run('lint', 'pnpm lint'),
      run('text', 'node scripts/check-text.mjs'),
      run('free stays free', 'node scripts/check-free.mjs'),
      run('tests', 'pnpm test'),
    ])),
  );
}

for (const {name, ok, seconds, output} of results) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(16)} ${seconds.toFixed(1)}s${ok ? '' : `\n${output}`}`);
}
if (build.ok) {
  const built = 'packages/core/dist/src';
  const bytes = readdirSync(built, {recursive: true}).reduce((sum, file) => sum + statSync(join(built, file)).size, 0);
  console.log(`core is ${Math.round(bytes / 1024)} KB`);
}
process.exitCode = results.every(({ok}) => ok) ? 0 : 1;
