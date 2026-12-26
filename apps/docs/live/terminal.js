import {EventEmitter} from 'node:events';
import * as unicode11 from '@xterm/addon-unicode11';
import xterm from '@xterm/headless';

/** The same emulator VS Code and Cursor use, without a window. `onDraw` is called when something changed. */
export function openTerminal(columns, rows, onDraw) {
  const terminal = new xterm.Terminal({cols: columns, rows, scrollback: 200, allowProposedApi: true});
  terminal.loadAddon(new (unicode11.Unicode11Addon ?? unicode11.default.Unicode11Addon)());
  terminal.unicode.activeVersion = '11';
  terminal.onWriteParsed(onDraw);

  let hasCursor = true;
  const stdout = Object.assign(new EventEmitter(), {
    isTTY: true,
    columns,
    rows,
    writable: true,
    write(data, encoding, callback) {
      const text = String(data);
      const [shown, hidden] = ['\x1b[?25h', '\x1b[?25l'].map(code => text.lastIndexOf(code));
      if (shown !== hidden) hasCursor = shown > hidden;
      terminal.write(text.replaceAll(/(?<!\r)\n/g, '\r\n'), () => (typeof encoding === 'function' ? encoding : callback)?.());
      return true;
    },
    getColorDepth: () => 24,
    hasColors: () => true,
    getWindowSize: () => [stdout.columns, stdout.rows],
    cork() {},
    uncork() {},
  });

  const typed = [];
  const stdin = Object.assign(new EventEmitter(), {isTTY: true, setRawMode: () => stdin, setEncoding() {}, resume() {}, pause() {}, ref() {}, unref() {}, read: () => typed.shift() ?? null});
  const type = bytes => {
    typed.push(bytes);
    stdin.emit('readable');
  };
  terminal.onData(type); // its answers to questions come in like keys

  return {
    stdout,
    stdin,
    type,
    resize(next) {
      terminal.resize(next, rows);
      stdout.columns = next;
      stdout.emit('resize');
    },
    /** One line of the window. */
    line: y => terminal.buffer.active.getLine(terminal.buffer.active.baseY + y),
    get columns() {
      return terminal.cols;
    },
    rows,
    /** Where someone types, if anywhere. */
    get cursor() {
      const {cursorX: x, cursorY: y} = terminal.buffer.active;
      return hasCursor ? {x, y} : undefined;
    },
    close: () => terminal.dispose(),
  };
}

const named = {Enter: '\r', Escape: '\x1b', Tab: '\t', Backspace: '\x7f', Delete: '\x1b[3~', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Home: '\x1b[H', End: '\x1b[F', PageUp: '\x1b[5~', PageDown: '\x1b[6~'};
const forTheBrowser = new Set(['c', 'v', 'x']);

/** What a terminal would send for a key on a page. Nothing for one that belongs to the browser. */
export function bytesOf({key, ctrlKey = false, altKey = false, shiftKey = false, metaKey = false}) {
  if (metaKey) return;
  if (key === 'Tab') return shiftKey ? '\x1b[Z' : '\t';
  if (key === 'Enter' && (shiftKey || altKey)) return '\x1b\r';
  if (named[key]) return named[key];
  if ([...key].length !== 1) return;
  if (ctrlKey) return /[a-z]/i.test(key) && !forTheBrowser.has(key.toLowerCase()) ? String.fromCodePoint(key.toLowerCase().codePointAt(0) & 31) : undefined;
  return altKey && /[a-z]/i.test(key) ? `\x1b${key}` : key;
}

const words = {up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', enter: 'Enter', esc: 'Escape', tab: 'Tab', space: ' ', home: 'Home', end: 'End', pageup: 'PageUp', pagedown: 'PageDown', backspace: 'Backspace', delete: 'Delete'};
/** The same for a key as the docs write it: `down`, `ctrl+r`, `y`. */
export function bytesOfName(name) {
  const parts = name.length > 1 ? name.split('+') : [name];
  const key = parts.at(-1);
  return bytesOf({key: words[key] ?? key, ctrlKey: parts.includes('ctrl') && parts.length > 1, altKey: parts.includes('alt') && parts.length > 1, shiftKey: parts.includes('shift') && parts.length > 1});
}
