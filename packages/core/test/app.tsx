import type {ReactNode} from 'react';
import {startApp, type AppOptions} from '../src/app/render-app.js';
import {makeTerm} from '../src/testing/index.js';

process.setMaxListeners(0); // many apps at once in one process, only here

export const wait = (ms: number) =>
  new Promise(done => {
    setTimeout(done, ms);
  });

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
  altEnter: '\x1b\r',
  altLeft: '\x1b[1;3D',
  altRight: '\x1b[1;3C',
  ctrl: (letter: string) => String.fromCharCode(letter.charCodeAt(0) - 96),
  paste: (text: string) => `\x1b[200~${text}\x1b[201~`,
};

export interface OpenOptions extends AppOptions {
  size?: [columns: number, rows: number];
  env?: Record<string, string>;
}

/** Starts an app in a fake terminal and waits for its first screen. */
export async function open(app: ReactNode, {size = [80, 24], env, ...options}: OpenOptions = {}) {
  const term = makeTerm(...size);
  const running = startApp(
    app,
    {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {TERM: 'xterm-256color', TERM_PROGRAM: 'vscode', SLASHTUI_THEME: 'dark', ...env}},
    options,
  );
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
    /** The rows with something on them. */
    rows: () => term.screen().filter(Boolean),
    ended: () => ended,
    /** Presses keys one after the other, without waiting in between unless there's a number. */
    async press(...input: (string | number)[]) {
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

/** Runs an app the way a log file or a CI run gets it. */
export async function runAsLog(app: ReactNode, {env, ...options}: Omit<OpenOptions, 'size'> = {}) {
  const collect = () => {
    let text = '';
    const stream = {isTTY: false, write: (chunk: string) => ((text += chunk), true), on() {}, off() {}, once() {}, removeListener() {}};
    return {stream: stream as unknown as NodeJS.WriteStream, text: () => text};
  };
  const [out, err] = [collect(), collect()];
  const before = process.exitCode;
  const running = startApp(app, {stdout: out.stream, stderr: err.stream, stdin: {isTTY: false} as NodeJS.ReadStream, env: {CI: '1', ...env}}, options);
  await Promise.race([running.waitUntilExit(), wait(300)]);
  running.unmount();
  await running.waitUntilExit();
  const code = process.exitCode;
  process.exitCode = before;
  return {out: out.text(), err: err.text(), code};
}
