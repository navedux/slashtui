// Runs the kit's own parts on a page: the same code people copy, in the same emulator their editor uses, on a canvas.
import {defineTheme, Stage, ThemeProvider} from '@slashtui/core';
import {createElement as h, useSyncExternalStore} from 'react';
import {startApp} from 'slashtui:start';
import {plays, parts, themes} from 'slashtui:parts';
import {cellOf, paint} from './paint.js';
import {bytesOf, bytesOfName, openTerminal} from './terminal.js';

export {bytesOf, cellOf, parts};

/** An app asks its terminal whether it's light or dark. A page can switch while it runs, so a light theme is on both sides. */
const bothSides = theme => (theme.name === 'paper' ? {...theme, dark: theme.light, window: {...theme.window, dark: theme.window.light}} : theme);
const made = new Map();
/** One of the themes, with what someone changed. */
export function themeOf({theme = 'slash', accent, border, spinner} = {}) {
  const key = [theme, accent, border, spinner].join();
  const base = bothSides(themes.find(({name}) => name === theme) ?? themes[0]);
  if (!made.has(key)) made.set(key, defineTheme({name: 'page', extends: base, ...(accent && {accent}), ...(border && {border}), ...(spinner && {spinner})}));
  return made.get(key);
}

const windowRows = 44;
const font = '"Geist Mono", ui-monospace, Menlo, monospace';
/** Someone who finished gets a moment to look at the end. */
const againMs = 2200;

/**
 * Starts a part on a canvas. It plays by itself until `start()` gives someone the keys, and again after `leave()`.
 * `onChange` hears about every new picture: how many rows it takes, and whether someone has the keys.
 */
export async function mount(canvas, {part, columns = 80, size = 15, rows: least = 1, options = {}, look = {}, still = false, onChange = () => {}, onLeave = () => {}}) {
  const {Demo, fillsWindow} = await parts[part]();
  await globalThis.document?.fonts?.load?.(`${size}px ${font}`);

  let now = {options, look, live: false, round: 0};
  const listeners = new Set();
  const change = more => {
    now = {...now, ...more};
    for (const listener of listeners) listener();
  };
  let again;
  function App() {
    const {options: chosen, look: {density, ...theme}, live, round} = useSyncExternalStore(listener => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }, () => now);
    const over = () => {
      again = setTimeout(() => change({round: now.round + 1}), againMs);
    };
    return h(ThemeProvider, {theme: themeOf(theme), density: density ?? 'comfortable'}, h(Stage, {key: round, play: plays[part] ?? [], live, onExit: over, onEscape: leave}, h(Demo, chosen)));
  }

  let most = least;
  let isStopped = false;
  let isDue = false;
  const used = () => {
    for (let y = terminal.rows - 1; y >= 0; y--) if (terminal.line(y)?.translateToString(true).trim()) return y + 1;
    return 0;
  };
  const draw = () => {
    isDue = false;
    if (isStopped) return;
    most = Math.max(most, used());
    paint(canvas, terminal, {rows: most, size, font, colors: themeOf(now.look).window.dark});
    onChange({rows: most, live: now.live});
  };
  const redraw = () => {
    if (isDue || isStopped) return;
    isDue = true;
    requestAnimationFrame(draw);
  };
  const terminal = openTerminal(columns, fillsWindow ? 18 : windowRows, redraw);
  const env = {TERM: 'xterm-256color', TERM_PROGRAM: 'vscode', COLORTERM: 'truecolor', SLASHTUI_THEME: 'dark', ...(still && {SLASHTUI_REDUCED_MOTION: '1'})};
  const app = startApp(h(App), {stdout: terminal.stdout, stderr: terminal.stdout, stdin: terminal.stdin, env}, {theme: themeOf(look), fullScreen: fillsWindow});

  function start() {
    clearTimeout(again);
    if (!now.live) change({live: true});
  }
  function leave() {
    clearTimeout(again);
    if (!now.live) return;
    change({live: false});
    onLeave();
  }
  return {
    start,
    leave,
    /** A key of the page. Says whether the part takes it. */
    key(event) {
      const bytes = bytesOf(event);
      if (bytes) terminal.type(bytes);
      return bytes !== undefined;
    },
    /** A key as the docs write it, like `ctrl+r`. */
    press: name => terminal.type(bytesOfName(name)),
    setOptions: next => change({options: next}),
    setLook(next) {
      change({look: next});
      redraw();
    },
    setColumns(next, nextSize = size) {
      size = nextSize;
      most = least = 1;
      if (next === terminal.columns) redraw();
      else terminal.resize(next);
    },
    get columns() {
      return terminal.columns;
    },
    /** What's on screen, as text. */
    text: () => Array.from({length: most}, (_, y) => terminal.line(y)?.translateToString(true) ?? '').join('\n'),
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
