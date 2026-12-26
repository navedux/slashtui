#!/usr/bin/env node
// Every part, in this terminal.
//   npx slashtui              all of them
//   npx slashtui prompt-box   one, to try
import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {print, renderApp, type Theme} from '@slashtui/core';
import {Gallery} from './gallery.js';
import {addCommand, parts, type Part} from './parts.js';
import {themes} from './themes.js';

const help = `Usage: npx slashtui [part] [--theme name]

  npx slashtui               every part, playing by itself
  npx slashtui prompt-box    one part, right here
  npx slashtui | cat         the names of all of them

  --theme     ${themes.map(({name}) => name).join(', ')}
  --no-color  no colours
  --help      this text
  --version   the version`;

function stop(why: string): void {
  console.error(`[error] ${why}`);
  process.exitCode = 1;
}

/** How many letters are different. */
function distance(a: string, b: string): number {
  let row = Array.from({length: b.length + 1}, (_, i) => i);
  for (const [i, letter] of [...a].entries()) {
    const next = [i + 1];
    for (const [j, other] of [...b].entries()) next.push(Math.min(next[j]! + 1, row[j + 1]! + 1, row[j]! + Number(letter !== other)));
    row = next;
  }
  return row.at(-1)!;
}
const plain = (name: string) => name.toLowerCase().replaceAll(/[^a-z]/g, '');

async function showOne(name: string, theme: Theme): Promise<void> {
  const part = parts.find(one => plain(one.name) === plain(name));
  if (!part) {
    const [close] = parts.toSorted((a, b) => distance(plain(a.name), plain(name)) - distance(plain(b.name), plain(name)));
    return stop(`There is no part called "${name}". ${close && distance(plain(close.name), plain(name)) <= 3 ? `Did you mean ${close.name}?` : 'Run slashtui | cat to see all of them.'}`);
  }
  if (part.play.length === 0) await print(<part.Demo />, {theme});
  else await renderApp(<part.Demo />, {theme, fullScreen: part.fillsWindow}).waitUntilExit();
  sayHowToAdd(part);
}

/** Stays in the terminal, ready to copy. Not on stdout, so what a part prints there can go into a file. */
const sayHowToAdd = ({name}: Part) => console.error(`\nAdd it to your project:\n  ${addCommand(name)}`);

async function showAll(theme: Theme): Promise<void> {
  let last: Part | undefined;
  await renderApp(<Gallery theme={theme} onChange={part => (last = part)} />, {fullScreen: true}).waitUntilExit();
  if (last) sayHowToAdd(last);
}

try {
  const {values, positionals} = parseArgs({
    allowPositionals: true,
    options: {theme: {type: 'string', default: 'slash'}, 'no-color': {type: 'boolean'}, help: {type: 'boolean', short: 'h'}, version: {type: 'boolean', short: 'v'}},
  });
  const theme = themes.find(({name}) => name === values.theme);
  if (values.help) console.log(help);
  else if (values.version) console.log((JSON.parse(readFileSync(new URL('../../../../package.json', import.meta.url), 'utf8')) as {version: string}).version);
  else if (!theme) stop(`--theme is ${themes.map(({name}) => name).join(', ').replace(/, ([^,]*)$/, ' or $1')}, not "${values.theme}"`);
  else await (positionals[0] === undefined ? showAll(theme) : showOne(positionals[0], theme));
} catch (error) {
  stop((error as Error).message);
}
