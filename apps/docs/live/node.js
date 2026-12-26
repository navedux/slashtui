// Just enough of Node for Ink and the kit to run in a browser. There are no files, no other programs and no real process here.

export class EventEmitter {
  #heard = new Map();
  on(name, listener) {
    this.#heard.set(name, [...(this.#heard.get(name) ?? []), listener]);
    return this;
  }
  once(name, listener) {
    const first = (...args) => {
      this.off(name, first);
      listener.apply(this, args);
    };
    first.listener = listener;
    return this.on(name, first);
  }
  off(name, listener) {
    this.#heard.set(name, this.listeners(name).filter(one => one !== listener && one.listener !== listener));
    return this;
  }
  emit(name, ...args) {
    const all = this.listeners(name);
    for (const listener of all) listener.apply(this, args);
    return all.length > 0;
  }
  addListener(name, listener) {
    return this.on(name, listener);
  }
  removeListener(name, listener) {
    return this.off(name, listener);
  }
  removeAllListeners(name) {
    if (name) this.#heard.delete(name);
    else this.#heard.clear();
    return this;
  }
  listeners(name) {
    return [...(this.#heard.get(name) ?? [])];
  }
  listenerCount(name) {
    return this.listeners(name).length;
  }
  setMaxListeners() {
    return this;
  }
}

export class Stream extends EventEmitter {}
export class Writable extends Stream {
  writable = true;
  constructor({write} = {}) {
    super();
    if (write) this._write = write;
  }
  write(chunk, encoding, callback) {
    const done = typeof encoding === 'function' ? encoding : callback;
    if (this._write) this._write(chunk, 'utf8', () => done?.());
    else done?.();
    return true;
  }
  end() {}
  destroy() {}
}
export class Readable extends Stream {
  #waiting = [];
  push(chunk) {
    this.#waiting.push(chunk);
    this.emit('readable');
  }
  read() {
    return this.#waiting.shift() ?? null;
  }
  setEncoding() {
    return this;
  }
  pause() {
    return this;
  }
  resume() {
    return this;
  }
  ref() {}
  unref() {}
  destroy() {}
}
export class PassThrough extends Readable {
  write(chunk, encoding, callback) {
    this.push(chunk);
    (typeof encoding === 'function' ? encoding : callback)?.();
    return true;
  }
  end() {}
}
export class ReadStream extends Readable {}

const notHere = () => {
  throw new Error('This needs a real terminal');
};
export {notHere as closeSync, notHere as execFileSync, notHere as mkdtemp, notHere as openSync, notHere as readFile, notHere as readFileSync, notHere as rm, notHere as spawn, notHere as writeFile};
export const existsSync = () => false;
export const tmpdir = () => '/';
export const homedir = () => '/';
export const release = () => '';
export const join = (...parts) => parts.join('/');
export const basename = path => path.split('/').pop();
export const dirname = path => path;
export const relative = (_from, to) => to;
export const fileURLToPath = url => url;
export const isatty = () => true;
export const format = (...parts) => parts.join(' ');
export const inspect = String;
export const stripVTControlCharacters = text => text.replaceAll(/\x1b\[[\d;?]*[a-z]/gi, '');
export const types = {isNativeError: value => value instanceof Error, isProxy: () => false};
export const isDeepStrictEqual = (a, b) => {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every(key => isDeepStrictEqual(a[key], b[key]));
};

const window80 = Object.assign(new Writable(), {isTTY: true, columns: 80, rows: 24});
export const process = Object.assign(new EventEmitter(), {
  argv: [],
  env: {FORCE_COLOR: '3', NODE_ENV: 'production'},
  exit() {},
  cwd: () => '/',
  hrtime: Object.assign(() => [0, 0], {bigint: () => 0n}),
  memoryUsage: () => ({}),
  nextTick: (run, ...args) => queueMicrotask(() => run(...args)),
  // Nobody presses ctrl+c on a page, so nothing has to hear about it.
  on: () => process,
  once: () => process,
  off: () => process,
  pid: 1,
  platform: 'linux',
  stderr: window80,
  stdin: new Readable(),
  stdout: window80,
  version: 'v22.0.0',
  versions: {},
});
export const {argv, cwd, env, nextTick, platform, stderr, stdin, stdout} = process;

/** A timer that knows what Node's knows. In a browser it's only a number. */
class Timer {
  constructor(id) {
    this.id = id;
  }
  ref() {
    return this;
  }
  unref() {
    return this;
  }
}
const idOf = timer => timer?.id ?? timer;
export const setTimeout = (...given) => new Timer(globalThis.setTimeout(...given));
export const setInterval = (...given) => new Timer(globalThis.setInterval(...given));
export const setImmediate = (run, ...given) => setTimeout(run, 0, ...given);
export const clearTimeout = timer => globalThis.clearTimeout(idOf(timer));
export const clearInterval = timer => globalThis.clearInterval(idOf(timer));
export const clearImmediate = clearTimeout;

/** The kit takes over console.log while an app runs. On a page it gets this one, and the real one stays free. */
export const console = Object.fromEntries(['debug', 'dir', 'error', 'info', 'log', 'table', 'trace', 'warn'].map(name => [name, (...args) => globalThis.console[name](...args)]));
export class Console {}

export default Object.assign(() => {}, {
  Console, EventEmitter, PassThrough, ReadStream, Readable, Stream, Writable,
  basename, dirname, existsSync, format, homedir, inspect, isatty, join, ok() {}, openSync: notHere, readFileSync: notHere, release, spawn: notHere, tmpdir,
});
