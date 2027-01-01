// Plays every part's example in the terminal emulator and writes down its best moment, its states and its log, for the website.
//   pnpm clips [part…] [--out folder]
import {fork} from 'node:child_process';
import {mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {markWidths} from '../apps/docs/site/code.js';

process.env.FORCE_COLOR = '3'; // read once, when Ink loads
const root = join(import.meta.dirname, '..');
const {startApp} = await import('../packages/core/dist/src/app/render-app.js');
const {keys, makeTerm, runAsLog} = await import('../packages/core/dist/src/testing/index.js');
const {parts} = await import('../packages/demo/dist/packages/demo/src/parts.js');
const {themes} = await import('../packages/demo/dist/packages/demo/src/themes.js');
const {probeOf, rowsAsHtml, textOf} = await import('./cells.mjs');
const {createElement: h} = createRequire(join(root, 'registry/package.json'))('react');

const [slash] = themes;
const wait = ms => new Promise(done => setTimeout(done, ms));
const frameMs = 40;

/** Opens an app in an emulator of its own. */
function open(app, {columns, rows = 24, ...options}) {
  const term = makeTerm(columns, rows);
  const env = {TERM: 'xterm-256color', TERM_PROGRAM: 'vscode', SLASHTUI_THEME: 'dark', COLORTERM: 'truecolor'};
  const running = startApp(app, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env}, {theme: probeOf(slash), ...options});
  return {
    press: bytes => void term.type(bytes),
    async screen() {
      await new Promise(done => term.emulator.write('', done));
      const bytes = term.bytes();
      return rowsAsHtml(term.emulator, {cursor: bytes.lastIndexOf('\x1b[?25h') > bytes.lastIndexOf('\x1b[?25l')});
    },
    async stop() {
      running.unmount();
      await running.waitUntilExit();
    },
  };
}

const bytesOf = key => (key.startsWith('ctrl+') ? keys.ctrl(key.at(-1)) : keys[key]);
/** The steps of a play, as moments: a number waits, `:down` presses a key, and anything else is typed letter by letter. */
const momentsOf = play =>
  play.flatMap(step => {
    if (typeof step === 'number') return [{ms: step}];
    if (/^:./.test(step)) return [{press: bytesOf(step.slice(1)), ms: 120}];
    return [...step].map(letter => ({press: letter, ms: 55}));
  });

const cut = screen => screen.slice(0, screen.findLastIndex(row => textOf(row)) + 1);
const ink = row => textOf(row).replaceAll(' ', '').length;
const endMs = 1200;

/** How high an example gets while it plays, and its screen at the fullest moment where it waits. */
async function record(part, columns) {
  const app = open(h(part.Demo, part.options), {columns, rows: part.fillsWindow ? 18 : 40, fullScreen: part.fillsWindow});
  const best = {rows: 1, screen: []};
  let most = -1;
  const look = async isRest => {
    const screen = cut(await app.screen());
    best.rows = Math.max(best.rows, screen.length);
    const full = screen.reduce((sum, row) => sum + ink(row), 0);
    if (isRest && full > most) [most, best.screen] = [full, screen];
  };
  for (const {press, ms} of momentsOf(part.play.length > 0 ? [...part.play, endMs] : [400])) {
    if (press) app.press(press);
    for (let left = ms; left > 0; left -= frameMs) {
      await wait(Math.min(left, frameMs));
      await look(false);
    }
    await look(!press); // where a play waits there is something to look at
  }
  await app.stop();
  return best;
}

/** What a phone has room for, and what a normal window is. */
const twoWidths = [48, 80];
/** What a card on the website has room for. An app leaves two of them free, and at 60 a part gets its wide look. */
const cardWidth = 62;
/** The narrowest place on the website. A part has no picture there, only the room it needs. */
const narrowest = 40;

/** Every state from registry/states, but the ones that only a test needs. */
async function statesOf(name) {
  const folder = join(root, 'registry/dist/states');
  const files = await Promise.all(readdirSync(folder).filter(one => one.endsWith('.js') && one !== 'kit.js').map(file => import(join(folder, file))));
  const wanted = files.flatMap(({states}) => Object.entries(states)).filter(([title, {part, foreign}]) => part === name && !foreign && !title.includes('in a log'));
  const show = async ({app, press = [], rows}, columns) => {
    const running = open(app, {columns, rows: rows ?? 40, fullScreen: rows !== undefined});
    await wait(400);
    for (const next of press) {
      if (typeof next !== 'number') running.press(next);
      await wait(typeof next === 'number' ? next : 80);
    }
    await wait(200);
    const screen = await running.screen();
    await running.stop();
    return cut(screen);
  };
  return Promise.all(
    wanted.map(async ([title, state]) => {
      const [small, normal] = await Promise.all(twoWidths.map(columns => show(state, columns)));
      return {title: title[0].toUpperCase() + title.slice(1), small, normal};
    }),
  );
}

const {values, positionals} = parseArgs({allowPositionals: true, options: {out: {type: 'string', default: join(root, 'apps/docs/clips')}, job: {type: 'string'}}});
/** The name at the top of the website is a part too. Its window is wide, so its signs are as big as the text of the page. */
const all = [...parts, {...parts.find(({name}) => name === 'dot-title'), name: 'mark', options: {children: 'slashui', texture: 'slashes', height: 16}, widths: markWidths}];
const wanted = all.filter(({name}) => positionals.length === 0 || positionals.includes(name));
/** A few at a time: most of the work is waiting. */
const each = (count, jobs, run) => {
  const left = [...jobs];
  return Promise.all(
    Array.from({length: count}, async () => {
      for (let next = left.shift(); next; next = left.shift()) await run(next);
    }),
  );
};

if (values.job) {
  const part = all.find(({name}) => name === values.job);
  // Six seconds are enough for the longest one. Many never end by themselves.
  const [stills, medium, narrow, states, {out, err, code}] = await Promise.all([Promise.all((part.widths ?? twoWidths).map(columns => record(part, columns))), record(part, cardWidth), record(part, narrowest), statesOf(part.name), runAsLog(h(part.Demo, part.options), {ms: 6000})]);
  writeFileSync(join(values.out, `${part.name}.json`), JSON.stringify({small: stills[0], medium, normal: stills[1], narrow: narrow.rows, states, log: {out, err, code: code ?? 0}}));
} else {
  const unknown = positionals.filter(name => !all.some(part => part.name === name));
  if (unknown.length > 0) {
    console.error(`No part is called ${unknown.join(' or ')}`);
    process.exit(1);
  }
  mkdirSync(values.out, {recursive: true});
  const began = Date.now();
  const failed = [];
  // Each part on its own, because a process has only one exit code.
  await each(14, wanted, ({name}) =>
    new Promise(done => {
      fork(import.meta.filename, ['--out', values.out, '--job', name]).on('exit', code => {
        if (code !== 0) failed.push(name);
        done();
      });
    }),
  );
  if (failed.length > 0) {
    console.error(`Not recorded: ${failed.join(', ')}`);
    process.exit(1);
  }
  console.log(`${wanted.length} parts recorded in ${((Date.now() - began) / 1000).toFixed(0)}s, in ${values.out}`);
}
process.exit(0);
