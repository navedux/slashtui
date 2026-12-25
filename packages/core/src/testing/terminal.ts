import {EventEmitter} from 'node:events';
import unicode11 from '@xterm/addon-unicode11';
import xterm from '@xterm/headless';

/** A fake terminal that feeds a real emulator, so tests read what a person would see. */
export interface TestTerminal {
  stdout: NodeJS.WriteStream;
  stdin: NodeJS.ReadStream;
  /** Everything written so far, codes included. */
  bytes(): string;
  /** The rows in the window right now. */
  screen(): string[];
  /** History and screen, with rows the terminal wrapped joined again. */
  text(): string;
  cursor(): {x: number; row: string};
  type(data: string): Promise<void>;
  resize(columns: number, rows: number): Promise<void>;
  /** Waits until the app has nothing left to draw, or exactly as long as you say. */
  settle(ms?: number): Promise<void>;
  /** The emulator itself, for colours: `emulator.buffer.active.getLine(0)?.getCell(0)?.getFgColor()`. */
  emulator: xterm.Terminal;
}

export interface TestTerminalOptions {
  /** How long anything takes to get from the app to the terminal, and back. In a real terminal that is never zero. */
  delay?: number;
}

export function makeTerm(columns: number, rows: number, {delay = 0}: TestTerminalOptions = {}): TestTerminal {
  const term = new xterm.Terminal({cols: columns, rows, scrollback: 5000, allowProposedApi: true});
  term.loadAddon(new unicode11.Unicode11Addon()); // the width table Cursor and VS Code use
  term.unicode.activeVersion = '11';

  const later = (run: () => void) => {
    if (delay > 0) setTimeout(run, delay);
    else run();
  };

  let bytes = '';
  const stdout = Object.assign(new EventEmitter(), {
    isTTY: true,
    columns,
    rows,
    writable: true,
    write(data: string | Uint8Array, encoding?: unknown, callback?: unknown) {
      bytes += String(data);
      const done = (typeof encoding === 'function' ? encoding : callback) as (() => void) | undefined;
      // A real terminal session turns a bare line break into "next line, first column".
      const lines = String(data).replace(/(?<!\r)\n/g, '\r\n');
      later(() => {
        term.write(lines, () => done?.());
      });
      return true;
    },
    getColorDepth: () => 24,
    hasColors: () => true,
    cork() {},
    uncork() {},
    getWindowSize: () => [stdout.columns, stdout.rows],
  });

  const typed: string[] = [];
  const stdin = Object.assign(new EventEmitter(), {
    isTTY: true,
    setRawMode: () => stdin,
    setEncoding() {},
    resume() {},
    pause() {},
    ref() {},
    unref() {},
    read: () => typed.shift() ?? null,
  });
  // Its answers to questions come in like keys, as in a real terminal.
  term.onData(data => {
    later(() => {
      typed.push(data);
      stdin.emit('readable');
    });
  });

  const flush = () =>
    new Promise<void>(done => {
      term.write('', done);
    });
  const pause = (ms: number) =>
    new Promise(done => {
      setTimeout(done, ms);
    });
  const settle = async (ms?: number) => {
    await pause(ms ?? 50);
    // On a busy computer an app draws late, so look again until it has been quiet. A spinner never is.
    if (ms === undefined) {
      for (let seen = -1, i = 0; seen !== bytes.length && i < 10; i++) {
        seen = bytes.length;
        await pause(40);
      }
    }
    await flush();
  };
  const row = (index: number) => term.buffer.active.getLine(index)?.translateToString(true) ?? '';

  return {
    stdout: stdout as unknown as NodeJS.WriteStream,
    stdin: stdin as unknown as NodeJS.ReadStream,
    bytes: () => bytes,
    screen: () => Array.from({length: term.rows}, (_, i) => row(term.buffer.active.baseY + i)),
    text() {
      const buffer = term.buffer.active;
      let all = '';
      for (let i = 0; i < buffer.length; i++) {
        if (i > 0 && !buffer.getLine(i)?.isWrapped) all += '\n';
        all += row(i);
      }
      return all;
    },
    cursor() {
      const {baseY, cursorX, cursorY} = term.buffer.active;
      return {x: cursorX, row: row(baseY + cursorY)};
    },
    async type(data) {
      typed.push(data);
      stdin.emit('readable');
      await settle();
    },
    async resize(nextColumns, nextRows) {
      await flush();
      // The terminal wraps its rows first. The app hears about it later.
      term.resize(nextColumns, nextRows);
      later(() => {
        Object.assign(stdout, {columns: nextColumns, rows: nextRows});
        stdout.emit('resize');
      });
      await flush();
    },
    settle,
    emulator: term,
  };
}
