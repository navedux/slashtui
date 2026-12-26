import type {Band, Tone} from '../theme/roles.js';
import {textWidth, wrapText} from './width.js';

/** A piece of text and what it means. Only the Text part decides what that looks like. */
export interface Span {
  text: string;
  tone?: Tone;
  band?: Band;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
}

export const plainText = (spans: readonly Span[]): string => spans.map(({text}) => text).join('');
export const spansWidth = (spans: readonly Span[]): number => textWidth(plainText(spans));

/** The part between two positions in the plain text. */
export function sliceSpans(spans: readonly Span[], from: number, to: number): Span[] {
  const slice: Span[] = [];
  let at = 0;
  for (const span of spans) {
    const text = span.text.slice(Math.max(0, from - at), Math.max(0, to - at));
    at += span.text.length;
    if (text) slice.push({...span, text});
  }
  return slice;
}

export interface SpanRow {
  spans: Span[];
  /** Position in the plain text just after this row. */
  end: number;
}

export function wrapSpans(spans: readonly Span[], width: number): SpanRow[] {
  let start = 0;
  return wrapText(plainText(spans), Math.max(1, width)).map(({text, end}) => {
    const row = {spans: sliceSpans(spans, start, start + text.length), end};
    start = end;
    return row;
  });
}

/** A line that keeps its indentation. Rows after the first hang a little further in. */
export function wrapHanging(spans: readonly Span[], width: number): Span[][] {
  if (spansWidth(spans) <= width) return [[...spans]];
  const text = plainText(spans);
  const indent = Math.min(text.length - text.trimStart().length, Math.floor(width / 2));
  const rows = wrapSpans(sliceSpans(spans, indent, text.length), width - indent - 2);
  return rows.map((row, i) => [{text: ' '.repeat(i === 0 ? indent : indent + 2)}, ...row.spans].filter(span => span.text));
}

/** For a drawing made cell by cell: neighbours that look the same become one piece. */
export function joinSpans(cells: readonly Span[]): Span[] {
  const joined: Span[] = [];
  for (const {text, ...look} of cells) {
    if (!text) continue;
    const last = joined.at(-1);
    const isSame = last && last.tone === look.tone && last.band === look.band && last.bold === look.bold && last.italic === look.italic && last.underline === look.underline && last.strike === look.strike;
    if (isSame) last.text += text;
    else joined.push({text, ...look});
  }
  return joined;
}
