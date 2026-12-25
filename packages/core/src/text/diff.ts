import {diffWordsWithSpace, parsePatch, structuredPatch, type StructuredPatchHunk} from 'diff';
import type {Band} from '../theme/roles.js';
import {codeLines} from './code.js';
import {safeText} from './safe.js';
import {plainText, sliceSpans, type Span} from './spans.js';

export type DiffSource = {patch: string} | {before: string; after: string};

export interface DiffOptions {
  /** Unchanged lines to keep around a change. For a patch, it already decided that. */
  contextLines?: number;
  language?: string;
  /** Mark the words that changed inside a line. */
  highlightWords?: boolean;
}

export interface DiffLine {
  kind: 'add' | 'remove' | 'same';
  /** Its number: in the old file for a removed line, otherwise in the new one. */
  line: number;
  spans: Span[];
}

/** Unchanged lines that were left out. */
export interface DiffGap {
  kind: 'gap';
  hidden: number;
}

export type DiffRow = DiffLine | DiffGap;

export interface Diff {
  rows: DiffRow[];
  added: number;
  removed: number;
}

/** A change in rows. Nothing in it can reach the terminal as a code, and nothing hides: invisible characters show as marks. */
export function diffLines(source: DiffSource, {contextLines = 3, language, highlightWords = false}: DiffOptions = {}): Diff {
  const {hunks, length} = readHunks(source, contextLines);
  const rows: DiffRow[] = [];
  let next = 1; // the first line of the new file that hasn't been shown
  for (const hunk of hunks) {
    if (hunk.newStart > next) rows.push({kind: 'gap', hidden: hunk.newStart - next});
    rows.push(...readHunk(hunk, language, highlightWords));
    next = hunk.newStart + hunk.newLines;
  }
  if (length !== undefined && hunks.length > 0 && length >= next) rows.push({kind: 'gap', hidden: length - next + 1});
  return {
    rows,
    added: rows.filter(({kind}) => kind === 'add').length,
    removed: rows.filter(({kind}) => kind === 'remove').length,
  };
}

function readHunks(source: DiffSource, context: number): {hunks: StructuredPatchHunk[]; length?: number} {
  if ('patch' in source) {
    try {
      return {hunks: parsePatch(source.patch).flatMap(({hunks}) => hunks)};
    } catch (error) {
      throw new Error(`This patch can't be read. ${error instanceof Error ? error.message : ''}`.trim());
    }
  }
  const [before, after] = [source.before, source.after].map(text => (text === '' || text.endsWith('\n') ? text : `${text}\n`)) as [string, string];
  const {hunks} = structuredPatch('', '', before, after, '', '', {context});
  return {hunks, length: after.split('\n').length - 1};
}

function readHunk(hunk: StructuredPatchHunk, language: string | undefined, highlightWords: boolean): DiffLine[] {
  const lines = hunk.lines.filter(line => !line.startsWith('\\')).map(line => ({mark: line[0], text: safeText(line.slice(1), {reveal: true})}));
  // Each side is coloured as a whole, so a comment over several lines stays a comment.
  const colorsOf = (hidden: string) => codeLines(lines.filter(({mark}) => mark !== hidden).map(({text}) => text).join('\n'), language);
  const [old, now] = [colorsOf('+'), colorsOf('-')];
  const rows: DiffLine[] = [];
  let [oldAt, newAt] = [0, 0];
  for (const {mark} of lines) {
    if (mark === '-') rows.push({kind: 'remove', line: hunk.oldStart + oldAt, spans: old[oldAt++]!});
    else {
      rows.push({kind: mark === '+' ? 'add' : 'same', line: hunk.newStart + newAt, spans: now[newAt++]!});
      if (mark !== '+') oldAt++;
    }
  }
  return highlightWords ? markWords(rows) : rows;
}

/** Pairs up removed and added lines that stand next to each other, and marks what's different between them. */
function markWords(rows: DiffLine[]): DiffLine[] {
  const result = [...rows];
  for (let i = 0; i < rows.length; ) {
    const count = (kind: DiffLine['kind'], from: number) => {
      let end = from;
      while (rows[end]?.kind === kind) end++;
      return end - from;
    };
    const removed = count('remove', i);
    const added = count('add', i + removed);
    if (removed > 0 && removed === added) {
      for (let pair = 0; pair < removed; pair++) {
        const [old, now] = [rows[i + pair]!, rows[i + removed + pair]!];
        const changes = diffWordsWithSpace(plainText(old.spans), plainText(now.spans));
        result[i + pair] = {...old, spans: paint(old.spans, changes.filter(({added: isNew}) => !isNew), 'removeWord')};
        result[i + removed + pair] = {...now, spans: paint(now.spans, changes.filter(({removed: isOld}) => !isOld), 'addWord')};
      }
    }
    i += Math.max(1, removed + added);
  }
  return result;
}

function paint(spans: Span[], parts: {value: string; added?: boolean; removed?: boolean}[], band: Band): Span[] {
  let at = 0;
  return parts.flatMap(({value, added, removed}) => {
    const slice = sliceSpans(spans, at, at + value.length);
    at += value.length;
    return added || removed ? slice.map(span => ({...span, band})) : slice;
  });
}
