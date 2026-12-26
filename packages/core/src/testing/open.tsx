import type {ReactNode} from 'react';
import {startApp, type AppOptions} from '../app/render-app.js';
import {makeTerm, type TestTerminal} from './terminal.js';

const wait = (ms: number) =>
  new Promise(done => {
    setTimeout(done, ms);
  });

/** What a terminal sends for each key. */
export const keys = {
  up: '\x1b[A',
  down: '\x1b[B',
  right: '\x1b[C',
  left: '\x1b[D',
  enter: '\r',
  esc: '\x1b',
  tab: '\t',
  shiftTab: '\x1b[Z',
  backspace: '\x7f',
  delete: '\x1b[3~',
  home: '\x1b[H',
  end: '\x1b[F',
  pageUp: '\x1b[5~',
  pageDown: '\x1b[6~',
  altEnter: '\x1b\r',
  altLeft: '\x1b[1;3D',
  altRight: '\x1b[1;3C',
  ctrl: (letter: string) => String.fromCharCode(letter.charCodeAt(0) - 96),
  paste: (text: string) => `\x1b[200~${text}\x1b[201~`,
};

export interface OpenOptions extends AppOptions {
  /** The window. 80 by 24 when you leave it out. */
  size?: [columns: number, rows: number];
  /** Environment settings, like `NO_COLOR`. */
  env?: Record<string, string>;
  pager?(text: string): Promise<void>;
}

export interface OpenApp extends TestTerminal {
  /** The rows in the window with something on them. */
  rows(): string[];
  /** Presses keys one after the other. A number waits that many milliseconds. */
  press(...input: (string | number)[]): Promise<void>;
  /** The app has left. */
  ended(): boolean;
  /** Always stop an app before you start the next one in the same file. A process has only one console. */
  stop(): Promise<void>;
}

/** Runs an app in a terminal emulator, so a test reads what a person would see. */
export async function openApp(app: ReactNode, {size = [80, 24], env, pager, ...options}: OpenOptions = {}): Promise<OpenApp> {
  const term = makeTerm(...size);
  const surroundings = {TERM: 'xterm-256color', TERM_PROGRAM: 'vscode', SLASHTUI_THEME: 'dark', ...env};
  const running = startApp(app, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: surroundings, pager}, options);
  let ended = false;
  void running.waitUntilExit().then(() => {
    ended = true;
  });
  // The first screen, and what the parts told each other after it.
  for (let last = '', i = 0; i < 25; i++) {
    await term.settle(40);
    if (i > 1 && term.text() !== '' && term.text() === last) break;
    last = term.text();
  }
  return {
    ...term,
    rows: () => term.screen().filter(Boolean),
    ended: () => ended,
    async press(...input) {
      for (const next of input) {
        if (typeof next === 'number') await wait(next);
        else await term.type(next);
      }
    },
    async stop() {
      running.unmount();
      await running.waitUntilExit();
    },
  };
}

/** Runs an app the way a log file or a CI run gets it, and leaves after `ms` at the latest. */
export async function runAsLog(
  app: ReactNode,
  {env, ms = 300, ...options}: Omit<OpenOptions, 'size' | 'pager'> & {ms?: number} = {},
): Promise<{out: string; err: string; code: number | string | null | undefined}> {
  const collect = () => {
    let text = '';
    const stream = {
      isTTY: false,
      write(chunk: string, done?: () => void) {
        text += chunk;
        done?.();
        return true;
      },
      on() {},
      off() {},
      once() {},
      removeListener() {},
    };
    return {stream: stream as unknown as NodeJS.WriteStream, text: () => text};
  };
  const [out, err] = [collect(), collect()];
  const before = process.exitCode;
  process.exitCode = undefined;
  const stdin = {isTTY: false} as NodeJS.ReadStream;
  const running = startApp(app, {stdout: out.stream, stderr: err.stream, stdin, env: {CI: '1', ...env}}, options);
  await Promise.race([running.waitUntilExit(), wait(ms)]);
  running.unmount();
  await running.waitUntilExit();
  const code = process.exitCode;
  process.exitCode = before;
  return {out: out.text(), err: err.text(), code};
}
