/* oxlint-disable no-control-regex */
import {isDeepStrictEqual} from 'node:util';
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
const eraseRow = '\x1b[K';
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

/** Before a redraw arrives, the window can be this much narrower again, or this much wider when a hand turns around. */
const columnsAhead = 8;
const columnsBack = 2;
/** No new size for this long: the drag is over, or it paused. */
const quietMs = 50;
/** The same, when the next columns would wrap a row, or undo a wrap. A redraw that's on its way then erases too few rows, or rows that aren't ours. */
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
  /** Ink may have more for the last picture. Nobody sees it before that. */
  private isUnfinished = false;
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
    /** Asks Ink to finish its picture. When it has, it writes nothing. Without this, every picture goes out at once. */
    private readonly finish?: () => void,
  ) {
    this.asks = rule !== undefined;
    const {columns, rows: height} = this.size();
    this.known = {columns, height, top: height - 1, lines: [], line: 0, cell: 0, above: 0};
    this.stdout = this.between(terminal);
    this.stderr = this.between(errors);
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
    const rowsAt = (columns: number) => total(rewrap(shown, Math.max(1, columns), this.rule!).lines);
    return rowsAt(shown.columns - columnsAhead) === total(shown.lines) && rowsAt(shown.columns + columnsBack) === total(shown.lines);
  }

  /** One more wrap can't push the live area out at the top of the window, where nothing can erase it. Free rows above it count, and free rows below. */
  hasRoom(): boolean {
    const {height, lines} = this.onScreen();
    return height - total(lines) >= 4;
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

  private show(): void {
    if (this.frozen) this.drawIfReady();
    else this.draw(this.frame);
  }

  private drawIfReady(): void {
    const {columns, top} = this.onScreen();
    // A redraw on its way could have arrived before or after the change, and rows that wrapped only leave at the top when there was no room below. Only the terminal knows.
    if (!this.frozen || this.isUnfinished || this.sent.some(({drawing}) => drawing || top < 0)) return;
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
    } else if (this.isUnfinished && (text === '' || !onlyCodes.test(text) || text.includes(showCursor))) {
      // Text doesn't wait, and neither does the cursor on its way back to the shell.
      this.isUnfinished = false;
      this.show();
      return this.write(stream, data, rest);
    } else if (onlyCodes.test(text) && erases.test(text)) {
      this.isUnfinished = false; // what's cleared before anyone saw it doesn't come later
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
    const before = this.frame;
    if (last) this.frame = this.read(last.text);
    // A console line above the same picture: there's nothing to finish, and the app may get busy right after it.
    const isSame = this.visible && !this.isUnfinished && isDeepStrictEqual(this.frame, before);
    if (!this.finish || isSame) return this.show();
    // Finishing can bring another picture. If that one asked too, an app that never rests would draw on every turn, and not 30 times a second.
    if (this.isUnfinished) return;
    this.isUnfinished = true;
    this.finish();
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
    // Not every terminal waits for the end of a redraw before it shows it. So a row goes right before the new one is written, and halfway there's never a hole.
    // Only history can be longer than a row, and after a new size a row can be in two pieces. Then everything goes first.
    const isRowByRow = !this.frozen && history.length === 0;
    say(this.terminal, startOfRedraw + hideCursor + (this.rule ? up(shown.above) + '\r' : goHome) + (isRowByRow ? '' : eraseDown));
    for (const {print} of history) say(print.stream, print.text);
    const written = isRowByRow ? rows.map((row, i) => (i < rows.length - 1 ? eraseRow : eraseDown) + row) : rows;
    say(this.terminal, wrapOff + written.join('\n') + wrapOn + up(rows.length - 1 - cursor.row));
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
