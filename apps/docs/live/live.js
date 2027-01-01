// Runs the kit's own parts on a page: the same code people copy, in the same emulator their editor uses, on a canvas.
import {codeLines, defineTheme, Stage} from '@slashtui/core';
import {createElement as h, useLayoutEffect, useSyncExternalStore} from 'react';
import {useScope} from 'slashtui:keys';
import {startApp} from 'slashtui:start';
import {ThemeRoot} from 'slashtui:theme';
import {plays, parts, themes} from 'slashtui:parts';
import {cellOf, paint} from './paint.js';
import {bytesOf, bytesOfName, openTerminal} from './terminal.js';

export {cellOf, codeLines, parts};

/** An app asks its terminal once whether it's light or dark. A page can change that while it runs: one of its themes is light. */
export const sideOf = ({theme} = {}) => (theme === 'paper' ? 'light' : 'dark');
const made = new Map();
/** One of the themes, with what someone changed. */
export function themeOf({theme = 'slash', accent, border, spinner} = {}) {
  const key = [theme, accent, border, spinner].join();
  const base = themes.find(({name}) => name === theme) ?? themes[0];
  if (!made.has(key)) made.set(key, defineTheme({name: 'page', extends: base, ...(accent && {accent}), ...(border && {border}), ...(spinner && {spinner})}));
  return made.get(key);
}

/** Lines, blocks and arrows. Read out loud they're only noise. */
const drawn = /[\u2190-\u21ff\u2500-\u25ff\u2800-\u28ff❯⬢]/g;
/** One row of the window for someone who hears it: its text, and what's marked in it by colour alone. */
function heardRow(line, columns, band) {
  let marked = '';
  for (let x = 0; line && x < columns; x++) {
    const cell = line.getCell(x);
    if (cell?.isInverse() || (cell?.isBgRGB() && cell.getBgColor() === band)) marked += cell.getChars() || ' ';
  }
  const text = line?.translateToString(true) ?? '';
  const clean = words => words.replaceAll(drawn, ' ').replaceAll(/\s+/g, ' ').trim();
  return {text: clean(text), marked: clean(marked), isAt: text.includes('❯')};
}

/** As many as in the recorded pictures, so a part is never higher than the picture it takes the place of. */
const windowRows = 40;
const font = 'OpenMono, "Geist Mono", ui-monospace, Menlo, monospace';
/** Someone who finished gets a moment to look at the end. */
const againMs = 2200;
/** Someone who just got the keys: the part has to start, and a question takes no key in its first 0.3 s. */
const readyMs = 400;
/** Before it answers a question by itself, there's time to read the question. */
const readMs = 3500;
/** These ask before something happens. Here the question stays, so a visitor is the one who answers. */
const asks = new Set(['diff-approval', 'permission-card']);
const playOf = part => {
  const play = plays[part] ?? [];
  if (typeof play.at(-1) !== 'string') return play;
  return [...play.slice(0, -1), readMs, ...(asks.has(part) ? [] : [play.at(-1)])];
};

/** Hears every key the part gets: a visitor's, and those it presses by itself. */
function Ears({onKey}) {
  const {router} = useScope();
  useLayoutEffect(() => {
    let heard = router.last;
    return router.subscribe(() => {
      if (router.last === heard) return;
      heard = router.last;
      onKey(heard.name);
    });
  }, [onKey, router]);
  return null;
}

/**
 * Starts a part on a canvas. `window` is how many rows its terminal has, and `settle` how many ms it gets before anybody sees it, so it can start full. It plays by itself until `start()` gives someone the keys, and again after `leave()`.
 * `onFail` hears about a part that broke. `onChange` hears about every new picture: how many rows it takes, and whether someone has the keys. `onKey` hears the name of every key.
 */
export async function mount(canvas, {part, columns = 80, size = 15, rows: least = 1, window: high = windowRows, settle = 0, play = playOf(part), options = {}, look = {}, still = false, onChange = () => {}, onKey = () => {}, onLeave = () => {}, onFail = () => {}}) {
  const {Demo, fillsWindow} = await parts[part]();
  await Promise.all([400, 600].map(weight => globalThis.document?.fonts?.load?.(`${weight} ${size}px ${font}`)));

  let now = {options, look, live: false, round: 0};
  const listeners = new Set();
  const change = more => {
    now = {...now, ...more};
    for (const listener of listeners) listener();
  };
  let again;
  function App() {
    const {options: chosen, look: {density = 'comfortable', ...theme}, live, round} = useSyncExternalStore(listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }, () => now);
    const over = () => {
      again = setTimeout(() => startAgain({round: now.round + 1}), againMs);
    };
    const surface = {appearance: sideOf(theme), colorLevel: 'truecolor', unicode: true, density};
    return h(ThemeRoot, {theme: themeOf(theme), surface}, h(Stage, {key: round, play, live, onExit: over, onEscape: leave}, h(Ears, {onKey}), h(Demo, chosen)));
  }

  let most = least;
  let isStopped = false;
  let isDue = false;
  let showsFrom = performance.now() + settle;
  let hearsFrom = 0;
  /** It starts from the beginning. What's on the canvas stays until it's ready again. */
  const startAgain = more => {
    showsFrom = performance.now() + settle;
    change(more);
  };
  const used = () => {
    for (let y = terminal.rows - 1; y >= 0; y--) if (terminal.line(y)?.translateToString(true).trim()) return y + 1;
    return 0;
  };
  const draw = () => {
    isDue = false;
    if (isStopped) return;
    if (performance.now() < showsFrom) return redraw();
    most = Math.max(most, used());
    paint(canvas, terminal, {rows: most, size, font, colors: themeOf(now.look).window[sideOf(now.look)]});
    onChange({rows: most, live: now.live});
  };
  const redraw = () => {
    if (isDue || isStopped) return;
    isDue = true;
    const left = showsFrom - performance.now();
    if (left > 0) setTimeout(draw, left);
    else requestAnimationFrame(draw);
  };
  const terminal = openTerminal(columns, fillsWindow ? 18 : high, redraw);
  const env = {TERM: 'xterm-256color', TERM_PROGRAM: 'vscode', COLORTERM: 'truecolor', SLASHTUI_THEME: 'dark', ...(still && {SLASHTUI_REDUCED_MOTION: '1'})};
  const app = startApp(h(App), {stdout: terminal.stdout, stderr: terminal.stdout, stdin: terminal.stdin, env}, {theme: themeOf(look), fullScreen: fillsWindow});

  app.waitUntilExit().catch(error => {
    isStopped = true;
    onFail(error);
  });

  const heard = () => {
    const band = Number.parseInt(String(themeOf(now.look)[sideOf(now.look)].accentBand[0]).slice(1), 16);
    return Array.from({length: most}, (_, y) => heardRow(terminal.line(y), terminal.columns, band));
  };
  let before = [];
  const settling = () => Math.max(0, hearsFrom - performance.now());
  const waiting = [];
  const send = () => {
    if (isStopped) return;
    if (settling() > 0) return void setTimeout(send, settling());
    for (const bytes of waiting.splice(0)) {
      before = heard();
      terminal.type(bytes);
    }
  };
  /** A key from before it's ready waits, or it would get lost. The ones after it wait behind it, so they stay in order. */
  const type = bytes => {
    if (waiting.push(bytes) === 1) send();
  };

  function start() {
    clearTimeout(again);
    if (now.live) return;
    startAgain({live: true});
    hearsFrom = performance.now() + Math.max(settle, readyMs);
  }
  function leave() {
    clearTimeout(again);
    if (!now.live) return;
    startAgain({live: false});
    onLeave();
  }
  return {
    start,
    leave,
    /** A key of the page. Says whether the part takes it. */
    key(event) {
      const bytes = bytesOf(event);
      if (bytes) type(bytes);
      return bytes !== undefined;
    },
    /** Whether Tab has something to do in it right now. Otherwise it leaves. */
    get takesTab() {
      return part === 'split-pane' || /\btab to answer\b/.test(this.text());
    },
    /** How many ms until it takes keys. */
    get settling() {
      return settling();
    },
    /** A key as the docs write it, like `ctrl+r`. */
    press: name => type(bytesOfName(name)),
    setOptions: next => change({options: next}),
    setLook(next) {
      change({look: next});
      redraw();
    },
    /** `rows` is how high it is at least from now on. Without it, it never gets lower. */
    setColumns(next, nextSize = size, rows = most) {
      size = nextSize;
      most = rows;
      if (next === terminal.columns) redraw();
      else terminal.resize(next);
    },
    get columns() {
      return terminal.columns;
    },
    /** What's on screen, as text. */
    text: () => Array.from({length: most}, (_, y) => terminal.line(y)?.translateToString(true) ?? '').join('\n'),
    /** What the last key changed, in words. Where a choice moved, only the choice. With `all`, the whole screen. */
    said({all = false} = {}) {
      const rows = heard();
      if (all) return rows.map(({text}) => text).filter(Boolean).join(' ');
      const changed = rows.filter((row, y) => row.text !== before[y]?.text || row.marked !== before[y]?.marked || row.isAt !== before[y]?.isAt);
      const chosen = changed.filter(({marked, isAt}) => marked || isAt);
      return (chosen.length > 0 ? chosen.map(({marked, text}) => marked || text) : changed.map(({text}) => text)).filter(Boolean).join(' ');
    },
    async stop() {
      if (isStopped) return;
      isStopped = true;
      clearTimeout(again);
      app.unmount();
      await app.waitUntilExit();
      terminal.close();
    },
  };
}
