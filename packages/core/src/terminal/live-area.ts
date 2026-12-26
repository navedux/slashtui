/* oxlint-disable no-control-regex */
import {textWidth} from '../text/width.js';
import {cutAtBottom, dropWhile, drawOn, resizeOn, type Drawing, type OnScreen, type Print, type Size} from './on-screen.js';
import {rewrap, total, type CursorRule} from './rewrap.js';

// Ink puts these two around every redraw. Inside, the live area always comes last, after new history or a console line.
const startOfRedraw = '\x1b[?2026h';
const endOfRedraw = '\x1b[?2026l';
const wrapOff = '\x1b[?7l';
const wrapOn = '\x1b[?7h';
const hideCursor = '\x1b[?25l';
const showCursor = '\x1b[?25h';
const eraseDown = '\x1b[J';
const goHome = '\x1b[H';
const up = (rows: number) => (rows > 0 ? `\x1b[${rows}A` : '');
const toColumn = (column: number) => `\x1b[${column + 1}G`;
/** Go to the last column and ask where that is. The answer holds the row we are on, and how wide the window was when this arrived. */
const whereAreWe = '\x1b[999C\x1b[6n';

const onlyCodes = /^(?:\x1b\[[\d;?]*[A-Za-z]|\r)*$/;
const erases = /\x1b\[(?:\d*J|2K)/;
/** What Ink writes before a frame to erase the last one, and after it to place the cursor. */
const eraseLast = /^(?:\x1b\[[\d?]*[ABGJKhl])*/;
const placeCursor = /(?:\x1b\[(?:\d*[ABG]|\?25[hl]))*$/;

/** The window can be this much narrower again before a redraw arrives. */
const columnsAhead = 8;
/** No new size for this long: the drag is over, or it paused. */
const quietMs = 50;
/** The same, when the next column would wrap a row. A redraw that's on its way then erases one row too few. */
const unsureMs = 150;
/** An answer that hasn't come by now is lost. When it was the first one, this terminal never answers. */
const patienceMs = 1000;
const readingMs = 100;
/** In a narrower window, the answer looks like a key (Shift+F3). */
const askableColumns = 20;
/** Before someone else gets the terminal, its last answers get this long. */
const lastAnswersMs = 200;

interface Frame {
  rows: string[];
  cursor: {row: number; column: number} | undefined;
}

/** Something we wrote and the terminal has not answered yet, with the sizes we heard of since. */
interface Sent {
  drawing?: Drawing;
  sizes: Size[];
}

/**
 * Draws the live area. Ink decides what is in it, but Ink erases by counting its own rows, and that count is wrong as soon as the terminal re-wraps one.
 * So we read what Ink writes, keep track of what is really on screen, and write our own redraw. After each one the terminal tells us how wide it was when it got it,
 * because the window can change size while a redraw is on its way.
 */
export class LiveArea {
  /** Give these two to Ink. */
  readonly stdout: NodeJS.WriteStream;
  readonly stderr: NodeJS.WriteStream;

  private frame: Frame = {rows: [''], cursor: undefined};
  /** Rows in the last frame we drew. */
  private height = 0;
  private known: OnScreen;
  private sent: Sent[] = [];
  /** A width the terminal told us about before we heard of it. */
  private early: number | undefined;

  private asks: boolean;
  private hasAnswered = false;
  private isSilent = false;
  private patience: NodeJS.Timeout | undefined;
  private onLastAnswer = () => {};

  /** New history and console lines that haven't been drawn yet. */
  private waiting: Print[] = [];
  /** What Ink has written since `startOfRedraw`. */
  private redraw: Print[] | undefined;
  /** False while another program has the terminal. */
  private visible = false;
  /** The first picture waits until everything in it has found its place. */
  private held: 'nothing yet' | 'a picture' | undefined;
  /** The window changed, so nothing is drawn until we know what the terminal made of it. */
  private frozen = false;
  /** How long the window has kept its size: 0, `quietMs` or `unsureMs`. */
  private stillFor = 0;
  private quiet: NodeJS.Timeout | undefined;

  constructor(
    private readonly terminal: NodeJS.WriteStream,
    errors: NodeJS.WriteStream,
    /** Undefined in full screen, where terminals don't re-wrap. */
    private readonly rule: CursorRule | undefined,
    /** The width Ink lays out at. */
    private readonly width: () => number,
  ) {
    this.asks = rule !== undefined;
    const {columns, rows: height} = this.size();
    this.known = {columns, height, top: height - 1, lines: [], line: 0, cell: 0, above: 0};
    this.stdout = this.between(terminal);
    this.stderr = this.between(errors);
  }

  /** Keeps pictures back until `release()`. Text, or the cursor on its way back to the shell, doesn't wait either. */
  hold(): void {
    this.held = 'nothing yet';
  }

  release(): void {
    const isDue = this.held === 'a picture';
    this.held = undefined;
    if (isDue) this.draw(this.frame);
  }

  /** The window has a new size. */
  resized(): void {
    const size = this.size();
    if (this.early !== undefined) {
      this.known = {...this.known, height: size.rows};
      if (this.early === size.columns) this.early = undefined;
    } else if (this.sent.length > 0) {
      this.sent.at(-1)!.sizes.push(size);
    } else {
      this.known = resizeOn(this.known, size, this.rule);
    }
    if (!this.visible) return;

    this.frozen = true;
    if (this.canAsk()) {
      this.terminal.write(whereAreWe + toColumn(this.onScreen().cell));
      this.send({sizes: []});
    }
    clearTimeout(this.quiet);
    this.stillFor = 0;
    this.quiet = setTimeout(this.pauseInDrag, quietMs);
  }

  /** The terminal's answer to `whereAreWe`. */
  answer(row: number, columns: number): void {
    const first = this.sent.shift();
    if (!first) return;
    this.hasAnswered = true;
    this.bePatient();

    // The window may have changed before the terminal got this. Then those sizes come first.
    let {known} = this;
    const sizes = [first, ...this.sent].map(sent => sent.sizes);
    while (known.columns !== columns) {
      const size = sizes.find(list => list.length > 0)?.shift();
      if (!size) this.early = columns;
      known = resizeOn(known, size ?? {columns, rows: known.height}, this.rule);
    }
    if (first.drawing) known = drawOn(known, first.drawing);
    known = cutAtBottom({...known, top: row - 1 - known.above});
    // History that is whole and above everything else is where it belongs.
    known = dropWhile(known, line => line.print !== undefined && !line.cut);
    this.known = first.sizes.reduce((shown, size) => resizeOn(shown, size, this.rule), known);

    if (this.sent.length === 0) this.onLastAnswer();
    this.drawIfReady();
  }

  /** Will the next few columns leave every row the way it is? */
  isSteady(): boolean {
    if (!this.rule) return true;
    const shown = this.onScreen();
    const narrower = Math.max(1, shown.columns - columnsAhead);
    return total(rewrap(shown, narrower, this.rule).lines) === total(shown.lines);
  }

  /** One more wrap can't push the live area out at the top of the window, where nothing can erase it. */
  hasRoom(): boolean {
    return this.onScreen().top >= 4;
  }

  /** Someone else gets the terminal. Wait for its last answer, or they would read it. */
  async rest(): Promise<void> {
    this.asks = false;
    if (this.sent.length > 0) {
      await new Promise<void>(done => {
        const timer = setTimeout(done, lastAnswersMs);
        this.onLastAnswer = () => {
          clearTimeout(timer);
          done();
        };
      });
    }
    this.giveUp();
    if (this.frozen) this.draw(this.frame);
  }

  wake(): void {
    this.asks = this.rule !== undefined && !this.isSilent;
  }

  close(): void {
    clearTimeout(this.quiet);
    clearTimeout(this.patience);
  }

  private size(): Size {
    return {columns: this.terminal.columns || 80, rows: this.terminal.rows || 24};
  }

  /** The same stream, but its writes come to us and it reports the size Ink should lay out at. */
  private between(stream: NodeJS.WriteStream): NodeJS.WriteStream {
    const isTerminal = stream === this.terminal;
    return new Proxy(stream, {
      get: (target, key) => {
        if (key === 'write') return (data: string | Uint8Array, ...rest: unknown[]) => this.write(target, data, rest);
        if (key === 'columns' && isTerminal) return this.width();
        // Ink wipes the window itself once a frame is as tall as it. Then we no longer know what is on screen, so it never hears that.
        if (key === 'rows' && isTerminal) return Math.max(this.size().rows, this.frame.rows.length + 1);
        const value = Reflect.get(target, key, target) as unknown;
        return typeof value === 'function' ? (value as (...args: unknown[]) => unknown).bind(target) : value;
      },
    });
  }

  /** What is on screen if everything we sent arrived before anything changed. */
  private onScreen(): OnScreen {
    let shown = this.known;
    for (const {drawing, sizes} of this.sent) {
      if (drawing) shown = drawOn(shown, drawing);
      for (const size of sizes) shown = resizeOn(shown, size, this.rule);
    }
    return shown;
  }

  private canAsk(): boolean {
    return this.asks && this.size().columns >= askableColumns;
  }

  private send(sent: Sent): void {
    this.sent.push(sent);
    if (!this.canAsk()) this.giveUp();
    else if (this.sent.length === 1) this.bePatient();
  }

  /** Answers can get lost on the way. Then the app goes on without them. */
  private bePatient(): void {
    clearTimeout(this.patience);
    if (this.sent.length === 0) return;
    this.patience = setTimeout(() => {
      // An app that was busy all this time runs its timers before it reads. The answer may be right there.
      this.patience = setTimeout(this.noAnswer, readingMs);
    }, patienceMs);
  }

  private readonly noAnswer = () => {
    if (!this.hasAnswered) {
      this.isSilent = true;
      this.asks = false;
    }
    this.giveUp();
    this.drawIfReady();
  };

  /** Without an answer, assume that everything arrived the way we sent it. */
  private giveUp(): void {
    clearTimeout(this.patience);
    this.known = dropWhile(this.onScreen(), line => line.print !== undefined);
    this.sent = [];
  }

  private readonly pauseInDrag = () => {
    if (this.stillFor === 0) this.quiet = setTimeout(this.pauseInDrag, unsureMs - quietMs);
    this.stillFor = this.stillFor === 0 ? quietMs : unsureMs;
    this.drawIfReady();
  };

  private drawIfReady(): void {
    // A redraw on its way could have arrived before or after the change. Only the terminal knows.
    if (!this.frozen || this.sent.some(({drawing}) => drawing)) return;
    const {columns} = this.onScreen();
    const fits = this.frame.rows.every(row => textWidth(row) <= columns);
    // An answer can change what we know is on screen, so this is decided here and not when the window changed.
    const isSteady = this.isSteady();
    if (this.stillFor >= (isSteady ? quietMs : unsureMs) || (isSteady && fits)) this.draw(this.frame);
  }

  private write(stream: NodeJS.WriteStream, data: string | Uint8Array, rest: unknown[]): boolean {
    const text = String(data);
    if (text === startOfRedraw) {
      this.redraw = [];
    } else if (text === endOfRedraw) {
      this.finishRedraw();
    } else if (this.redraw) {
      this.redraw.push({stream, text});
    } else if (this.held === 'a picture' && (text === '' || !onlyCodes.test(text) || text.includes(showCursor))) {
      // Ink writes nothing at the end of a flush, to hear when it's out. By then the picture is complete.
      this.release();
      return this.write(stream, data, rest);
    } else if (onlyCodes.test(text) && erases.test(text)) {
      if (this.held) this.held = 'nothing yet'; // what's cleared before anyone saw it doesn't come later
      // Ink also clears when the window changes. We are waiting for the terminal then, and erase it ourselves.
      if (!this.frozen) this.draw(undefined);
    } else {
      return stream.write(data as string, ...(rest as []));
    }
    return true;
  }

  private finishRedraw(): void {
    const parts = this.redraw ?? [];
    this.redraw = undefined;
    const last = parts.pop();
    this.waiting.push(...parts.filter(({text}) => !onlyCodes.test(text)));
    if (last) this.frame = this.read(last.text);
    if (this.held) this.held = 'a picture';
    else if (this.frozen) this.drawIfReady();
    else this.draw(this.frame);
  }

  /** Takes Ink's last write apart: the rows, and where it wants the cursor. */
  private read(data: string): Frame {
    const body = data.replace(eraseLast, '');
    const text = body.replace(placeCursor, '');
    const codes = text ? body.slice(text.length) : data;
    const rows = text ? text.split('\n') : this.frame.rows;
    if (!codes.endsWith(showCursor)) return {rows, cursor: undefined};

    let row = rows.length - 1;
    for (const [, count] of codes.matchAll(/\x1b\[(\d*)A/g)) row -= Number(count || 1);
    const [, lastColumn] = Array.from(codes.matchAll(/\x1b\[(\d*)G/g)).at(-1) ?? [];
    const column = Number(lastColumn || 1) - 1;
    // Something taller than the window is below it, so there's no place for the cursor.
    if (row < 0) return {rows, cursor: undefined};
    // Terminal.app moves a cursor that stands past the end of its row to the next row on every resize. So it always stands on a character.
    const missing = column + 1 - textWidth(rows[row] ?? '');
    return {rows: missing > 0 ? rows.with(row, rows[row] + ' '.repeat(missing)) : rows, cursor: {row, column}};
  }

  /** Erase what is ours, print history, and draw the frame. Without a frame, leave the place empty. */
  private draw(frame: Frame | undefined): void {
    const now = this.onScreen();
    // After a new size, start again from the first line that is still ours. What has left the window can't be erased, so it isn't printed again either.
    // Any other time, only the last frame has to go.
    const shown = this.frozen
      ? dropWhile(now, (_line, top) => top < 0)
      : dropWhile(now, (_line, _top, index) => index < now.lines.length - this.height);
    const fresh: Print[] = this.waiting.splice(0).flatMap(({stream, text}) => {
      const lines = text.replace(/\n$/, '').split('\n');
      return lines.map(line => ({stream, text: line + '\n'}));
    });
    const history = [
      ...shown.lines.filter(line => line.print).map(({cells, print}) => ({cells, rows: 1, print: print!})),
      ...fresh.map(print => ({cells: textWidth(print.text), rows: 1, print})),
    ];
    const rows = frame?.rows ?? [''];
    const cursor = frame?.cursor ?? {row: rows.length - 1, column: 0};

    // Neighbouring pieces for one stream go out as one write.
    const pieces: Print[] = [];
    const say = (stream: NodeJS.WriteStream, text: string) => {
      const piece = pieces.at(-1);
      if (piece?.stream === stream) piece.text += text;
      else pieces.push({stream, text});
    };
    say(this.terminal, startOfRedraw + hideCursor + (this.rule ? up(shown.above) + '\r' : goHome) + eraseDown);
    for (const {print} of history) say(print.stream, print.text);
    say(this.terminal, wrapOff + rows.join('\n') + wrapOn + up(rows.length - 1 - cursor.row));
    say(this.terminal, (this.canAsk() ? whereAreWe : '') + toColumn(cursor.column) + (frame?.cursor ? showCursor : '') + endOfRedraw);
    for (const {stream, text} of pieces) stream.write(text);

    this.visible = frame !== undefined;
    this.height = rows.length;
    this.frozen = false;
    clearTimeout(this.quiet);
    this.send({
      drawing: {up: shown.above, history: history.filter(({print}) => print.stream.isTTY), frame: rows.map(textWidth), cursor},
      sizes: [],
    });
  }
}
