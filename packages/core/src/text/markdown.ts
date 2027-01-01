import type {IconName, Tone} from '../theme/roles.js';
import {codeLines} from './code.js';
import {plainText, sliceSpans, spansWidth, wrapHanging, wrapSpans, type Span} from './spans.js';
import {textWidth, wrapText} from './width.js';

export interface Line {
  spans: Span[];
  /** Position in the source just after this row. */
  end: number;
}

type Marks = Pick<Record<IconName, string>, 'bullet' | 'guide' | 'line' | 'success' | 'unchecked'>;
const unicodeMarks: Marks = {bullet: '•', guide: '│', line: '─', success: '✓', unchecked: '□'};

export interface MarkdownAt {
  width: number;
  /** Leave out what was printed already: everything before this position. */
  from?: number;
  /** Nothing more is coming. */
  done?: boolean;
  /** Marks from the theme. */
  icons?: Marks;
}

/** One line of the source. `end` includes its line break. */
interface SourceLine {
  text: string;
  start: number;
  end: number;
  /** Its line break is here, so it can't change any more. */
  complete: boolean;
}

/**
 * Markdown that is still being written, in rows. It works line by line: a line that is complete never changes again.
 * `settled` says how many of the rows are certain. Those can go into history.
 */
export function markdownLines(text: string, {width, from = 0, done = false, icons = unicodeMarks}: MarkdownAt): {lines: Line[]; settled: number} {
  const source = splitSource(text, done);
  const lines: Line[] = [];
  let settled = 0;
  let isOpen = false; // a row can still change, so nothing after it can be printed
  let blankFrom: number | undefined;
  const add = (rows: Line[], certain: number) => {
    if (!isOpen) settled += certain;
    isOpen ||= certain < rows.length;
    lines.push(...rows);
  };

  for (let i = 0; i < source.length; ) {
    const line = source[i]!;
    if (!line.text.trim()) {
      if (lines.length > 0 || from > 0) blankFrom ??= line.start;
      i++;
      continue;
    }
    // Any number of empty lines is one empty row. It comes with whatever follows it.
    if (blankFrom !== undefined && blankFrom >= from) add([{spans: [], end: line.start}], 1);
    blankFrom = undefined;

    const fence = /^(\s*)(`{3,}|~{3,})([^`]*)$/.exec(line.text);
    const table = fence ? undefined : findTable(source, i, done);
    if (fence) {
      const [, indent, mark, info] = fence as unknown as [string, string, string, string];
      const isEnd = ({text: row, complete}: SourceLine) => {
        const end = row.trim();
        return end.length > 0 && end === mark[0]!.repeat(end.length) && (end.length >= mark.length || !complete);
      };
      let next = i + 1;
      while (next < source.length && !isEnd(source[next]!)) next++;
      const body = source.slice(i + 1, next);
      const strip = new RegExp(`^\\s{0,${indent.length}}`);
      const code = codeLines(body.map(row => row.text.replace(strip, '')).join('\n'), info.trim().split(/\s/)[0]);
      const prefix = ' '.repeat(Math.min(indent.length, Math.floor(width / 2)) + 2);
      for (const [at, row] of body.entries()) {
        if (row.end <= from) continue;
        const rows = wrapHanging(code[at] ?? [], width - prefix.length);
        const certain = row.complete ? rows.length : 0;
        add(rows.map(spans => ({spans: spans.length > 0 ? [{text: prefix}, ...spans] : [], end: row.end})), certain);
      }
      i = next + 1;
    } else if (table) {
      const rows = drawTable(table.rows, width, icons);
      if (table.end > from) add(rows, table.closed ? rows.length : 0);
      i += table.rows.length;
    } else {
      if (line.end > from) {
        const {rows, certain} = drawLine(line, width, from, icons);
        add(rows, mayBecomeTable(source, i, done) ? 0 : certain);
      }
      i++;
    }
  }
  const last = lines.at(-1);
  if (done && last) last.end = text.length;
  return {lines, settled};
}

function splitSource(text: string, done: boolean): SourceLine[] {
  const lines: SourceLine[] = [];
  for (let start = 0; start < text.length; ) {
    const lineBreak = text.indexOf('\n', start);
    const end = lineBreak === -1 ? text.length : lineBreak + 1;
    lines.push({text: text.slice(start, lineBreak === -1 ? end : lineBreak), start, end, complete: done || lineBreak !== -1});
    start = end;
  }
  return lines;
}

/* One line */

interface LineStart {
  /** In front of the first row, and in front of the ones after it. Both are equally wide. */
  first: Span[];
  rest: Span[];
  /** Where the words start in the line. */
  at: number;
  style: Omit<Span, 'text'>;
}

/** What a line begins with: a heading, a list, a quote. */
function readStart(text: string, width: number, icons: Marks): LineStart {
  const quote = /^\s*((?:>\s?)+)/.exec(text);
  if (quote) {
    const inside = readStart(text.slice(quote[0].length), width, icons);
    const guides: Span[] = quote[1]!.match(/>/g)!.map(() => ({text: `${icons.guide} `, tone: 'subtle'}));
    return {first: [...guides, ...inside.first], rest: [...guides, ...inside.rest], at: quote[0].length + inside.at, style: {tone: 'muted', ...inside.style}};
  }
  const heading = /^ {0,3}#{1,6}\s+/.exec(text);
  if (heading) return {first: [], rest: [], at: heading[0].length, style: {tone: 'heading', bold: true}};

  const [whole, spaces = '', marker = '', task = ''] = /^(\s*)(?:([-*+]|\d{1,9}[.)])\s+(?:(\[[ xX]\])\s+)?)?/.exec(text)!;
  const indent = ' '.repeat(Math.min(spaces.length, Math.floor(width / 2)));
  if (!marker) return {first: indent ? [{text: indent}] : [], rest: indent ? [{text: indent}] : [], at: spaces.length, style: {}};
  const isDone = /x/i.test(task);
  const mark = task ? (isDone ? icons.success : icons.unchecked) : /\d/.test(marker) ? marker : icons.bullet;
  const tone: Tone = isDone ? 'success' : 'muted';
  return {
    first: [...(indent ? [{text: indent}] : []), {text: `${mark} `, tone}],
    rest: [{text: indent + ' '.repeat(textWidth(mark) + 1)}],
    at: whole.length,
    style: {},
  };
}

function drawLine(line: SourceLine, width: number, from: number, icons: Marks): {rows: Line[]; certain: number} {
  if (/^ {0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line.text)) {
    return {rows: [{spans: [{text: icons.line && icons.line.repeat(width), tone: 'subtle'}], end: line.end}], certain: line.complete ? 1 : 0};
  }
  const {first, rest, at, style} = readStart(line.text, width, icons);
  const {pieces, openAt} = readWords(line.text.slice(at), line.start + at, style, !line.complete);
  const words = plainText(pieces);
  const position = (index: number) => {
    let start = 0;
    for (const piece of pieces) {
      if (index === start) return piece.outer;
      if (index < start + piece.text.length) return piece.at + index - start;
      start += piece.text.length;
    }
    return line.end;
  };
  let skip = 0;
  for (const piece of pieces) skip += Math.max(0, Math.min(piece.text.length, from - piece.at));

  const rows: Line[] = [];
  let start = skip;
  for (const {text, end} of wrapText(words.slice(skip), Math.max(1, width - spansWidth(first)))) {
    const spans = sliceSpans(pieces, start, start + text.length).map(({text: part, ...look}) => clean(part, look));
    rows.push({spans: joined([...(start === 0 ? first : rest), ...spans]), end: position(skip + end)});
    start = skip + end;
  }
  if (line.complete) return {rows, certain: rows.length};
  const open = rows.findIndex(({end}) => end > openAt);
  return {rows, certain: Math.min(rows.length - 1, open === -1 ? rows.length : open)};
}

/* The words in a line */

/** Text that stands in the source exactly like this, starting at `at`. */
interface Piece extends Span {
  at: number;
  /** The same, with the marks in front of it. */
  outer: number;
}

const clean = (text: string, {tone, bold, italic, underline, strike}: Omit<Span, 'text'>): Span => ({
  text,
  ...(tone && {tone}),
  ...(bold && {bold}),
  ...(italic && {italic}),
  ...(underline && {underline}),
  ...(strike && {strike}),
});

const special = /\\[!-/:-@[-`{-~]|`+|\*{1,3}|_{1,3}|~~|!?\[|https?:\/\/[^\s<>]+|<https?:\/\/[^\s<>]+>|<br\s*\/?>/g;
const wholeLink = /^!?\[((?:[^[\]]|\[[^\]]*\])*)\]\(\s*([^\s()]*(?:\([^\s()]*\)[^\s()]*)*)(?:\s+"[^"]*")?\s*\)/;
const startOfLink = /^!?\[[^\]]*(?:\](?:\([^)]*)?)?$/;
/** Nobody writes a link with more words than this. */
const longestName = 1000;
const looks: Record<string, Omit<Span, 'text'>> = {
  '*': {italic: true},
  '_': {italic: true},
  '**': {bold: true},
  '__': {bold: true},
  '***': {bold: true, italic: true},
  '___': {bold: true, italic: true},
  '~~': {strike: true},
};

/**
 * Bold, code, links and so on. While a line is still coming in, a mark that has no partner yet can get one.
 * `openAt` is the first of those: nothing from there on is certain.
 */
function readWords(text: string, start: number, style: Omit<Span, 'text'>, isGrowing: boolean): {pieces: Piece[]; openAt: number} {
  const pieces: Piece[] = [];
  let openAt = Infinity;
  let marksFrom: number | undefined;
  /** Marks that have no partner up to that point. The next one of the same kind won't either, so nobody looks twice. */
  const alone = new Set<string>();
  /** Marks that opened something without an end so far. A second one changes nothing. */
  const open = new Set<string>();
  /** The next `](`. No link without one, so a `[` far away from it isn't looked at twice. */
  let nameEnd = 0;

  const put = (at: number, to: number, look: Omit<Span, 'text'>, shown = text.slice(at, to)) => {
    if (!shown) return;
    pieces.push({text: shown, ...look, at: start + at, outer: start + (marksFrom ?? at)});
    marksFrom = undefined;
  };
  const hide = (at: number) => {
    marksFrom ??= at;
  };

  const read = (begin: number, limit: number, look: Omit<Span, 'text'>) => {
    let at = begin;
    let plainFrom = begin;
    const flush = () => put(plainFrom, at, look);
    special.lastIndex = begin;
    for (let match = special.exec(text); match && match.index < limit; match = special.exec(text)) {
      const mark = match[0];
      at = match.index;
      const after = at + mark.length;
      const resume = (next: number) => {
        plainFrom = next;
        special.lastIndex = next;
      };

      if (mark[0] === '\\') {
        flush();
        hide(at);
        plainFrom = at + 1;
        special.lastIndex = after;
      } else if (mark[0] === '`') {
        const close = findCode(text, after, limit, mark);
        if (close === -1 && !isGrowing) continue;
        flush();
        hide(at);
        const end = close === -1 ? limit : close;
        const padded = close !== -1 && /^ .*\S.* $/.test(text.slice(after, end)) ? 1 : 0;
        put(after + padded, end - padded, {...look, tone: 'code'});
        if (close === -1) {
          openAt = Math.min(openAt, start + at);
          return;
        }
        resume(end + mark.length);
      } else if (mark in looks) {
        const isWord = (character: string | undefined) => character !== undefined && /[\p{L}\p{N}_]/u.test(character);
        const opens = after < limit && !/\s/.test(text[after]!) && !(mark[0] === '_' && isWord(text[at - 1]));
        const isLast = after === text.length;
        if (!opens && !(isLast && isGrowing)) continue;
        const kind = `${mark}${limit}`;
        const close = opens && !alone.has(kind) ? findClose(text, after, limit, mark) : -1;
        if (opens && close === -1) alone.add(kind);
        if (close !== -1) {
          flush();
          hide(at);
          read(after, close, {...look, ...looks[mark]});
          resume(close + mark.length);
        } else if (isGrowing) {
          openAt = Math.min(openAt, start + at);
          // One star is often just a star. Two are hardly ever.
          if (mark.length === 1 && !isLast) continue;
          flush();
          hide(at);
          if (open.has(mark)) {
            resume(after);
            continue;
          }
          open.add(mark);
          read(after, limit, {...look, ...looks[mark]});
          return;
        }
      } else if (mark.endsWith('[')) {
        const rest = text.slice(at, limit);
        if (nameEnd < after) {
          const next = text.indexOf('](', after);
          nameEnd = next === -1 ? Infinity : next;
        }
        const link = nameEnd - after <= longestName ? wholeLink.exec(rest) : undefined;
        if (link) {
          flush();
          hide(at);
          const [whole, name, address] = link as unknown as [string, string, string];
          const nameAt = at + mark.length;
          const addressAt = nameAt + name.length + 1 + /^\(\s*/.exec(rest.slice(mark.length + name.length + 1))![0].length;
          if (name && name !== address) {
            read(nameAt, nameAt + name.length, {...look, tone: 'link', underline: true});
            put(nameAt + name.length, 0, {...look, tone: 'muted'}, ' ');
            put(addressAt - 1, addressAt, {...look, tone: 'muted'}, '(');
            put(addressAt, addressAt + address.length, {...look, tone: 'muted'});
            put(addressAt + address.length, 0, {...look, tone: 'muted'}, ')');
          } else put(addressAt, addressAt + address.length, {...look, tone: 'link', underline: true});
          resume(at + whole.length);
        } else if (isGrowing && startOfLink.test(rest)) {
          openAt = Math.min(openAt, start + at);
          flush();
          hide(at);
          const name = rest.slice(mark.length).split(']')[0]!;
          put(after, after + name.length, {...look, tone: 'link', underline: true});
          return;
        }
      } else if (mark.startsWith('<br')) {
        flush();
        put(at, 0, look, ' ');
        resume(after);
      } else {
        flush();
        const isWrapped = mark[0] === '<';
        const address = isWrapped ? mark.slice(1, -1) : mark.slice(0, limit - at).replace(/(?:[.,;:!?'"*_]|\)(?!.*\())+$/, '');
        if (isWrapped) hide(at);
        const addressAt = at + (isWrapped ? 1 : 0);
        put(addressAt, addressAt + address.length, {...look, tone: 'link', underline: true});
        resume(isWrapped ? after : at + address.length);
      }
    }
    at = limit;
    if (plainFrom < limit) flush();
  };
  read(0, text.length, style);
  return {pieces, openAt};
}

function findCode(text: string, from: number, limit: number, mark: string): number {
  const runs = /`+/g;
  runs.lastIndex = from;
  for (let run = runs.exec(text); run && run.index < limit; run = runs.exec(text)) {
    if (run[0].length === mark.length) return run.index;
  }
  return -1;
}

/** The partner of `**` and the like: right after a word, and not inside code. */
function findClose(text: string, from: number, limit: number, mark: string): number {
  const candidates = /\\.|`+|\*+|_+|~~/g;
  candidates.lastIndex = from;
  for (let found = candidates.exec(text); found && found.index < limit; found = candidates.exec(text)) {
    const [run] = found;
    if (run[0] === '`') {
      const end = findCode(text, candidates.lastIndex, limit, run);
      if (end !== -1) candidates.lastIndex = end + run.length;
    } else if (run[0] === mark[0] && run.length >= mark.length && !/\s/.test(text[found.index - 1]!)) {
      const end = found.index + run.length;
      const isInsideWord = run[0] === '_' && end < text.length && /[\p{L}\p{N}]/u.test(text[end]!);
      if (!isInsideWord && (run.length === mark.length || run.length === 3)) return found.index + run.length - mark.length;
    }
  }
  return -1;
}

/* Tables */

const delimiter = /^\s*\|?(?:\s*:?-+:?\s*\|)+(?:\s*:?-+:?\s*)?$|^\s*\|\s*:?-+:?\s*$/;
const isTableRow = (line: SourceLine | undefined): line is SourceLine => line !== undefined && line.text.includes('|');

/** The line under this one could still turn it into the top of a table. */
function mayBecomeTable(source: readonly SourceLine[], at: number, done: boolean): boolean {
  if (done || !isTableRow(source[at])) return false;
  const next = source[at + 1];
  return next === undefined || (!next.complete && /^[\s|:-]*$/.test(next.text));
}

function findTable(source: readonly SourceLine[], at: number, done: boolean): {rows: SourceLine[]; end: number; closed: boolean} | undefined {
  const next = source[at + 1];
  if (!isTableRow(source[at]) || !next || !delimiter.test(next.text)) return undefined;
  let end = at + 2;
  while (isTableRow(source[end])) end++;
  const rows = source.slice(at, end);
  return {rows, end: rows.at(-1)!.end, closed: done || source[end]?.complete === true};
}

const cellsOf = (text: string): string[] =>
  text
    .trim()
    .replace(/^\||(?<!\\)\|$/g, '')
    .split(/(?<!\\)\|/)
    .map(cell => cell.trim().replaceAll('\\|', '|'));

function drawTable([header, rule, ...body]: SourceLine[], width: number, icons: Marks): Line[] {
  const gap = 2;
  const read = (row: SourceLine, look: Omit<Span, 'text'>) =>
    cellsOf(row.text).map(cell => readWords(cell, 0, look, false).pieces.map(({text, ...rest}) => clean(text, rest)));
  const head = read(header!, {bold: true});
  const cells = body.map(row => read(row, {}));
  const isNumber = (spans: Span[] | undefined) => !spans || /^[\s\d.,%$€£+-]*$/.test(plainText(spans));
  const isRight = cellsOf(rule!.text).map((mark, column) =>
    /^:?-+:?$/.test(mark) && mark.includes(':') ? mark.endsWith(':') && !mark.startsWith(':') : cells.length > 0 && cells.every(row => isNumber(row[column])),
  );

  const widths = head.map((cell, column) => Math.max(1, spansWidth(cell), ...cells.map(row => spansWidth(row[column] ?? []))));
  const room = Math.max(widths.length, width - gap * (widths.length - 1));
  // Too wide: the widest column gives way first, one cell at a time.
  for (let over = widths.reduce((sum, cell) => sum + cell, 0) - room; over > 0; over--) {
    widths[widths.indexOf(Math.max(...widths))]!--;
  }

  const draw = (row: Span[][], end: number): Line[] => {
    const columns = widths.map((cell, column) => wrapSpans(row[column] ?? [], cell));
    const height = Math.max(...columns.map(rows => rows.length));
    return Array.from({length: height}, (_, y) => {
      const spans: Span[] = [];
      for (const [column, rows] of columns.entries()) {
        const cell = rows[y]?.spans ?? [];
        const space = ' '.repeat(widths[column]! - spansWidth(cell));
        const between = column > 0 ? ' '.repeat(gap) : '';
        if (isRight[column]) spans.push({text: between + space}, ...cell);
        else spans.push({text: between}, ...cell, {text: column < widths.length - 1 ? space : ''});
      }
      return {spans: joined(spans), end};
    });
  };
  const line: Span[] = widths.map((cell, column) => ({text: (column > 0 ? ' '.repeat(gap) : '') + icons.line.repeat(cell), tone: 'subtle'}));
  return [...draw(head, header!.end), {spans: joined(line), end: rule!.end}, ...cells.flatMap((row, i) => draw(row, body[i]!.end))];
}

/** The words without their marks, for someone who listens. */
export function plainMarkdown(text: string): string {
  const icons: Marks = {bullet: '-', guide: '', line: '', success: 'done:', unchecked: 'open:'};
  const {lines} = markdownLines(text, {width: Infinity, done: true, icons});
  return lines.map(({spans}) => plainText(spans).trimEnd()).join('\n').replaceAll(/\n{3,}/g, '\n\n');
}

/** Neighbours that look the same become one. */
function joined(spans: readonly Span[]): Span[] {
  const result: Span[] = [];
  for (const span of spans) {
    if (!span.text) continue;
    const last = result.at(-1);
    if (last && JSON.stringify({...last, text: ''}) === JSON.stringify({...span, text: ''})) last.text += span.text;
    else result.push({...span});
  }
  return result;
}
