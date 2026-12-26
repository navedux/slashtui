import {diffWordsWithSpace, parsePatch, structuredPatch, type StructuredPatch, type StructuredPatchHunk} from 'diff';
import type {Band} from '../theme/roles.js';
import {codeLines, languageOf} from './code.js';
import {safeText} from './safe.js';
import {plainText, sliceSpans, type Span} from './spans.js';

export type DiffSource = {patch: string} | {before: string; after: string};

export interface DiffOptions {
  /** The file people think this is about. A patch that says something else shows it. */
  filename?: string;
  /** Unchanged lines to keep around a change. 3 when nobody says it. A patch has decided that already. */
  contextLines?: number;
  language?: string;
  /** Mark the words that changed inside a line, and not only the line. */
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

/** Not a line of the file: the name of the next one, or what else the patch does. */
export interface DiffNote {
  kind: 'note';
  text: string;
}

export type DiffRow = DiffLine | DiffGap | DiffNote;

export interface Diff {
  rows: DiffRow[];
  added: number;
  removed: number;
  /** How many files it is about. */
  files: number;
  /** Nobody can tell what this patch does. Then the rows are the patch itself. */
  problem?: string;
}

interface FileChange {
  notes: string[];
  hunks: StructuredPatchHunk[];
  language?: string;
  /** Lines in the new file, when that's known. */
  length?: number;
}

/** A change in rows. Nothing in it can reach the terminal as a code, and nothing hides: whatever else a patch does stands in a row too. */
export function diffLines(source: DiffSource, options: DiffOptions = {}): Diff {
  const {language, highlightWords = false} = options;
  let read: {files: FileChange[]; stray: string[]};
  try {
    read = 'patch' in source ? readPatch(source.patch, options) : {files: [compare(source, options)], stray: []};
  } catch (error) {
    const {patch} = source as {patch: string};
    const problem = `This patch can't be read. ${error instanceof Error ? error.message : ''}`.trim();
    return {rows: patch.trimEnd().split(/\r?\n/).map(note), added: 0, removed: 0, files: 1, problem};
  }
  const rows: DiffRow[] = read.stray.map(note);
  for (const {notes, hunks, length, language: own = language} of read.files) {
    rows.push(...notes.map(note));
    let next = 1; // the first line of the new file that hasn't been shown
    for (const hunk of hunks) {
      if (hunk.newStart > next) rows.push({kind: 'gap', hidden: hunk.newStart - next});
      rows.push(...readHunk(hunk, own, highlightWords));
      next = hunk.newStart + hunk.newLines;
    }
    if (length !== undefined && hunks.length > 0 && length >= next) rows.push({kind: 'gap', hidden: length - next + 1});
  }
  return {
    rows,
    added: rows.filter(({kind}) => kind === 'add').length,
    removed: rows.filter(({kind}) => kind === 'remove').length,
    files: Math.max(1, read.files.length),
  };
}

const note = (text: string): DiffNote => ({kind: 'note', text: safeText(text, {reveal: true})});

function compare({before, after}: {before: string; after: string}, {contextLines: context = 3}: DiffOptions): FileChange {
  const [old, now] = [before, after].map(text => (text === '' || text.endsWith('\n') ? text : `${text}\n`)) as [string, string];
  const {hunks} = structuredPatch('', '', old, now, '', '', {context});
  return {notes: [], hunks, length: now.split('\n').length - 1};
}

function readPatch(patch: string, {filename}: DiffOptions): {files: FileChange[]; stray: string[]} {
  if (!patch.trim()) return {files: [], stray: []};
  const found = parsePatch(patch).map(file => ({...whatHappens(file), hunks: file.hunks})).filter(({name, hunks}) => name || hunks.length > 0);
  if (found.length === 0) throw new Error();
  const files = found.map(({name, does, hunks}): FileChange => {
    const isExpected = found.length === 1 && (!filename || !name || name === filename || filename.endsWith(`/${name}`));
    return {notes: does.length > 0 ? does : isExpected || !name ? [] : [name], hunks, ...(found.length > 1 && {language: languageOf(name)})};
  });
  return {files, stray: strayLines(patch)};
}

/** What a patch does to a file, besides changing lines in it. */
function whatHappens({oldFileName, newFileName, index, isCreate, isDelete, isCopy, oldMode, newMode}: StructuredPatch): {name: string; does: string[]} {
  const nothing = '/dev/null';
  // Git writes a/ and b/ in front of the names. A folder can be called that too, so only when both have it.
  const isPrefixed = [[oldFileName, 'a/'], [newFileName, 'b/']].every(([name, prefix]) => name === nothing || name?.startsWith(prefix!));
  const [old, now] = [oldFileName, newFileName].map(name => (name && isPrefixed && name !== nothing ? name.slice(2) : name));
  const name = (now === nothing ? old : now) ?? index ?? '';
  if (isCreate || old === nothing) return {name, does: [`${name} is new${newMode && newMode !== '100644' ? `, with mode ${newMode}` : ''}`]};
  if (isDelete || now === nothing) return {name, does: [`${old} is deleted`]};
  return {
    name,
    does: [
      ...(old === now ? [] : [isCopy ? `${old} is copied to ${now}` : `${old} becomes ${now}`]),
      ...(oldMode && newMode && oldMode !== newMode ? [`${name} gets mode ${newMode} instead of ${oldMode}`] : []),
    ],
  };
}

const gitHeader = /^(?:(?:dis)?similarity index|index|(?:old|new|deleted file|new file) mode|(?:rename|copy) (?:from|to)) /;
const header = /^(?:---|\+\+\+|diff|Index:) |^={3,}$|^\\ |^-- $|^\s*$/;

/** What stands outside the changes and isn't a header that was read above. Someone who says yes has to see it. */
function strayLines(patch: string): string[] {
  const stray: string[] = [];
  let isGit = false; // right under "diff --git"
  let [old, fresh] = [0, 0]; // lines left in this change
  for (const line of patch.split(/\r?\n/)) {
    if (old > 0 || fresh > 0) {
      if (!/^[+\\]/.test(line)) old--;
      if (!/^[-\\]/.test(line)) fresh--;
      continue;
    }
    const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
    if (hunk) [old, fresh] = [Number(hunk[1] ?? 1), Number(hunk[2] ?? 1)];
    isGit = line.startsWith('diff --git ') || (isGit && gitHeader.test(line));
    if (!hunk && !isGit && !header.test(line)) stray.push(line);
  }
  return stray;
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
