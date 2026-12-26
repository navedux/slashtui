// What was free once stays free. Everything people can copy is in free-forever.json, and nothing in there may be gone.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildRegistry} from './registry.mjs';

export function freeProblems(free, names) {
  return [
    ...free.filter(name => !names.includes(name)).map(name => `${name} was free and is gone. It has to come back.`),
    ...names.filter(name => !free.includes(name)).map(name => `${name} is new. Add it to free-forever.json, and then it's free for good.`),
  ];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const free = JSON.parse(readFileSync(join(import.meta.dirname, '../free-forever.json'), 'utf8'));
  const {items} = buildRegistry();
  const problems = freeProblems(free, items.filter(({categories}) => categories[0] !== 'examples').map(({name}) => name));
  // The first line says which kit a file belongs to. Nothing of another one gets in here.
  for (const {path, content} of items.flatMap(({files}) => files)) if (!content.startsWith('// slashtui ')) problems.push(`${path} doesn't start with "// slashtui"`);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  }
}
