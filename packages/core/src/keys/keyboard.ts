/* oxlint-disable no-control-regex */

// Terminals answer questions on the same line keys come in on.
/** A setting or a colour: starts with ESC ] or ESC P, ends with BEL or ESC \. */
const setting = String.raw`\x1b[\]P][^\x07\x1b]*(?:\x07|\x1b\\)`;
/** Where the cursor is. With a column under 20 it's a key instead, like Shift+F3. */
const position = String.raw`\x1b\[(?<row>\d+);(?<column>[2-9]\d|\d{3,})R`;
const reply = new RegExp(`${setting}|${position}`);
/** One of those, cut in two on its way. */
const startOfReply = /\x1b[\]P][^\x07\x1b]*\x1b?$|\x1b\[\d+(?:;\d*)?$|\x1b\[?$/;
/** Longer than this and it was someone pressing Esc, or Option+]. */
const unfinishedMs = 50;

export interface Keyboard {
  /** Give this to Ink. It reads like stdin, minus the terminal's replies. */
  stream: NodeJS.ReadStream;
  /** Called when the terminal says where its cursor is. */
  onPosition(row: number, column: number): void;
  /** Write a question to the terminal. Undefined when no answer matches in time. A later answer is dropped. */
  ask(question: string, answer: RegExp, timeoutMs: number): Promise<RegExpExecArray | undefined>;
  /** Stop reading, because another program gets the keys now. Adding a listener starts it again. */
  rest(): Promise<void>;
  close(): void;
}

export function openKeyboard(source: NodeJS.ReadStream, stdout: Pick<NodeJS.WriteStream, 'write'>): Keyboard {
  let question: {answer: RegExp; done(match?: RegExpExecArray): void} | undefined;
  let typed = ''; // ready for Ink
  let unfinished = '';
  let timer: NodeJS.Timeout | undefined;

  const answered = (match: RegExpExecArray) => {
    if (match.groups?.row) {
      keyboard.onPosition(Number(match.groups.row), Number(match.groups.column));
      return;
    }
    const answer = question?.answer.exec(match[0]);
    if (answer) question?.done(answer);
  };

  /** Keys go to `typed`, replies to whoever asked. */
  const sort = (chunk: string) => {
    clearTimeout(timer);
    let text = unfinished + chunk;
    unfinished = '';
    for (let match = reply.exec(text); match; match = reply.exec(text)) {
      typed += text.slice(0, match.index);
      text = text.slice(match.index + match[0].length);
      answered(match);
    }
    const start = text.search(startOfReply);
    if (start !== -1) {
      unfinished = text.slice(start);
      text = text.slice(0, start);
      timer = setTimeout(() => {
        typed += unfinished;
        unfinished = '';
        source.emit('readable');
      }, unfinishedMs);
    }
    typed += text;
  };

  const readSource = () => {
    for (let chunk = source.read() as string | null; chunk !== null; chunk = source.read() as string | null) sort(String(chunk));
  };
  const read = () => {
    readSource();
    const text = typed;
    typed = '';
    return text === '' ? null : text;
  };
  const listen = (event: string, listener: () => void) => {
    source.addListener(event, listener);
    // Keys pressed before the app was ready are still waiting.
    if (event === 'readable' && typed) queueMicrotask(() => source.emit('readable'));
    return stream;
  };
  const stream: NodeJS.ReadStream = new Proxy(source, {
    get(target, key) {
      if (key === 'read') return read;
      if (key === 'addListener' || key === 'on') return listen;
      const value = Reflect.get(target, key, target) as unknown;
      return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    },
  });

  source.setRawMode(true); // or the terminal prints its answers on screen
  const keyboard: Keyboard = {
    stream,
    onPosition() {},
    ask: (text, answer, timeoutMs) =>
      new Promise(resolve => {
        const done = (match?: RegExpExecArray) => {
          clearTimeout(limit);
          source.removeListener('readable', readSource);
          question = undefined;
          resolve(match);
        };
        const limit = setTimeout(done, timeoutMs);
        question = {answer, done};
        source.setEncoding('utf8');
        source.addListener('readable', readSource);
        stdout.write(text);
      }),
    // Ink only takes its listener away. Node would go on reading, and swallow the first key meant for the other program.
    async rest() {
      await new Promise(process.nextTick); // the stream notices one tick later that nobody listens
      source.pause();
      await new Promise(process.nextTick);
    },
    close() {
      clearTimeout(timer);
      source.setRawMode(false);
    },
  };
  return keyboard;
}
