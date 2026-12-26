// Plays every part's example in the terminal emulator and writes down what's on screen, for the website.
//   pnpm clips [part…] [--out folder]
import {fork} from 'node:child_process';
import {mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {parseArgs} from 'node:util';

process.env.FORCE_COLOR = '3'; // read once, when Ink loads
const root = join(import.meta.dirname, '..');
const {startApp} = await import('../packages/core/dist/src/app/render-app.js');
const {keys, makeTerm, runAsLog} = await import('../packages/core/dist/src/testing/index.js');
const {parts} = await import('../packages/demo/dist/packages/demo/src/parts.js');
const {frames, themes} = await import('../packages/demo/dist/packages/demo/src/themes.js');
const {probeOf, rowsAsHtml, screenAt, textOf} = await import('./cells.mjs');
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
    written: () => term.bytes().length,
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

const ink = row => textOf(row).replaceAll(' ', '').length;
const endMs = 1200;

/** An example from its first moment to its last. */
async function record(part, columns) {
  const app = open(h(part.Demo), {columns, rows: part.fillsWindow ? 18 : 24, fullScreen: part.fillsWindow});
  const text = [];
  const known = new Map();
  const frames = [];
  let last = [];
  let seen = 0;
  let isOver = false;
  let began = 0;
  const look = async () => {
    if (app.written() === seen) return;
    seen = app.written();
    const screen = await app.screen();
    const now = Date.now();
    if (frames.length === 0) {
      if (!screen.some(Boolean)) return;
      began = now;
    }
    const changes = screen.flatMap((row, y) => {
      if (row === (last[y] ?? '')) return [];
      if (!known.has(row)) known.set(row, text.push(row) - 1);
      return [y, known.get(row)];
    });
    if (changes.length > 0 || frames.length === 0) frames.push([now - began, ...changes]);
    last = screen;
  };
  const watching = (async () => {
    while (!isOver) {
      await look();
      await wait(frameMs);
    }
  })();
  // Where the play waits there is something to look at.
  const rests = [];
  for (const {press, ms} of momentsOf(part.play)) {
    if (press) app.press(press);
    await wait(ms);
    if (!press) rests.push(frames.length - 1);
  }
  await wait(part.play.length > 0 ? endMs : 400);
  isOver = true;
  await watching;
  await look();
  await app.stop();

  const clip = {columns, rows: last.length, text, frames, still: 0};
  if (screenAt(clip, frames.length - 1).join('\n') !== last.join('\n')) throw new Error(`${part.name} at ${columns} columns: the recording doesn't end like the screen did`);
  rests.push(frames.length - 1);

  // As high as its highest moment, and still on the fullest one where it waited.
  let height = 1;
  let most = -1;
  for (const i of frames.keys()) {
    const screen = screenAt(clip, i);
    height = Math.max(height, screen.findLastIndex(row => textOf(row)) + 1);
    const full = screen.reduce((sum, row) => sum + ink(row), 0);
    if (rests.includes(i) && full > most) [most, clip.still] = [full, i];
  }
  clip.rows = height;
  clip.frames = frames.map(([ms, ...changes]) => [ms, ...changes.filter((_, i) => changes[i - (i % 2)] < height)]);
  return clip;
}

const cut = screen => screen.slice(0, screen.findLastIndex(row => textOf(row)) + 1);
/** What a phone has room for, and what a normal window is. */
const twoWidths = [48, 80];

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

/** The agent's screen at its first question, in every frame and both densities. Themes that differ only in colours share a picture. */
async function recordLooks(columns) {
  const looks = {};
  const others = themes.filter(theme => Object.values(theme.dark).some(([color]) => typeof color === 'string' && !color.startsWith('#')));
  const {Demo, play} = parts.find(({name}) => name === 'agent-turn');
  await Promise.all(
    [slash, ...others].flatMap(theme =>
      frames.flatMap(border =>
        ['comfortable', 'compact'].map(async density => {
          const app = open(h(Demo), {columns, theme: probeOf({...theme, border}), density});
          for (const {press, ms} of momentsOf(play.slice(0, 2))) {
            if (press) app.press(press);
            await wait(ms);
          }
          await wait(8000);
          looks[`${theme.name} ${border} ${density}`] = await app.screen();
          await app.stop();
        }),
      ),
    ),
  );
  const rows = Math.max(...Object.values(looks).map(screen => cut(screen).length));
  save(`looks-${columns}`, {columns, rows, looks: Object.fromEntries(Object.entries(looks).map(([name, screen]) => [name, screen.slice(0, rows)]))});
}

const {values, positionals} = parseArgs({allowPositionals: true, options: {out: {type: 'string', default: join(root, 'apps/docs/clips')}, job: {type: 'string'}}});
const wanted = parts.filter(({name}) => positionals.length === 0 || positionals.includes(name));
const save = (name, content) => writeFileSync(join(values.out, `${name}.json`), JSON.stringify(content));
/** A few at a time: most of the work is waiting. */
const each = (count, all, run) => {
  const left = [...all];
  return Promise.all(
    Array.from({length: count}, async () => {
      for (let next = left.shift(); next; next = left.shift()) await run(next);
    }),
  );
};
const lasts = ({play}) => momentsOf(play).reduce((sum, {ms}) => sum + ms, 0);

if (values.job === 'rest') {
  const [part] = wanted;
  // Six seconds are enough for the longest one. Many never end by themselves.
  const [states, {out, err, code}] = await Promise.all([statesOf(part.name), runAsLog(h(part.Demo), {ms: 6000})]);
  save(part.name, {states, log: {out, err, code: code ?? 0}});
} else if (values.job === 'looks') {
  await Promise.all(twoWidths.map(recordLooks));
} else if (values.job) {
  await each(20, wanted.toSorted((a, b) => lasts(b) - lasts(a)), async part => save(`${part.name}-${values.job}`, await record(part, Number(values.job))));
} else {
  const unknown = positionals.filter(name => !parts.some(part => part.name === name));
  if (unknown.length > 0) {
    console.error(`No part is called ${unknown.join(' or ')}`);
    process.exit(1);
  }
  mkdirSync(values.out, {recursive: true});
  const began = Date.now();
  let failed = 0;
  const run = (job, names) =>
    new Promise(done => {
      fork(import.meta.filename, [...names, '--out', values.out, '--job', job]).on('exit', code => {
        if (code !== 0) failed++;
        done();
      });
    });
  await Promise.all([
    each(3, ['48', '80', '120'], width => run(width, positionals)),
    // Each part on its own, because a process has only one exit code.
    each(14, wanted, ({name}) => run('rest', [name])),
    wanted.length === parts.length && run('looks', []),
  ]);
  if (failed > 0) process.exit(1);
  console.log(`${wanted.length} parts recorded in ${((Date.now() - began) / 1000).toFixed(0)}s, in ${values.out}`);
}
process.exit(0);
