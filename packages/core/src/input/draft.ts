import {useState} from 'react';
import type {KeyBinding} from '../keys/router.js';
import {splitCharacters, textWidth} from '../text/width.js';

/** What someone is typing. `at` is where the cursor is, never inside a character. */
export interface Draft {
  text: string;
  at: number;
}

export const emptyDraft: Draft = {text: '', at: 0};
export const draftOf = (text: string): Draft => ({text, at: text.length});

/** The app put another text in its place. What stands after the cursor stays after it. */
export function replaceText({text: before, at}: Draft, text: string): Draft {
  const after = before.slice(at);
  if (text.endsWith(after)) return {text, at: text.length - after.length};
  let place = 0;
  for (const character of splitCharacters(text)) {
    if (place + character.length > at) break;
    place += character.length;
  }
  return {text, at: place};
}

export type EditCommand =
  | 'left'
  | 'right'
  | 'wordLeft'
  | 'wordRight'
  | 'lineStart'
  | 'lineEnd'
  | 'deleteBack'
  | 'deleteForward'
  | 'deleteWord'
  | 'clearLine';

export const editKeys: readonly KeyBinding<EditCommand>[] = [
  {keys: ['left'], command: 'left'},
  {keys: ['right'], command: 'right'},
  {keys: ['alt+left', 'ctrl+left', 'alt+b'], command: 'wordLeft', help: 'move by word'},
  {keys: ['alt+right', 'ctrl+right', 'alt+f'], command: 'wordRight', help: 'move by word'},
  {keys: ['ctrl+a', 'home'], command: 'lineStart', help: 'start of the line'},
  {keys: ['ctrl+e', 'end'], command: 'lineEnd', help: 'end of the line'},
  {keys: ['backspace'], command: 'deleteBack'},
  {keys: ['delete'], command: 'deleteForward'},
  {keys: ['ctrl+w', 'alt+backspace'], command: 'deleteWord', help: 'delete a word'},
  {keys: ['ctrl+u'], command: 'clearLine', help: 'delete the line'},
];

const wordBefore = /(?:[\p{L}\p{N}\p{M}_]+|[^\s\p{L}\p{N}\p{M}_]+)?\s*$/u;
const wordAfter = /^\s*(?:[\p{L}\p{N}\p{M}_]+|[^\s\p{L}\p{N}\p{M}_]+)?/u;

export function edit({text, at}: Draft, command: EditCommand): Draft {
  const before = text.slice(0, at);
  const after = text.slice(at);
  const lineStart = before.lastIndexOf('\n') + 1;
  const lineLeft = after.indexOf('\n') === -1 ? after.length : after.indexOf('\n');
  const back = splitCharacters(before).at(-1)?.length ?? 0;
  const forward = splitCharacters(after)[0]?.length ?? 0;
  const word = wordBefore.exec(before)![0].length;
  const cut = (from: number, to: number): Draft => ({text: text.slice(0, from) + text.slice(to), at: from});
  switch (command) {
    case 'left':
      return {text, at: at - back};
    case 'right':
      return {text, at: at + forward};
    case 'wordLeft':
      return {text, at: at - word};
    case 'wordRight':
      return {text, at: at + wordAfter.exec(after)![0].length};
    case 'lineStart':
      return {text, at: lineStart};
    case 'lineEnd':
      return {text, at: at + lineLeft};
    case 'deleteBack':
      return cut(at - back, at);
    case 'deleteForward':
      return cut(at, at + forward);
    case 'deleteWord':
      return cut(at - word, at);
    case 'clearLine':
      return cut(lineStart, at + lineLeft);
  }
}

/* oxlint-disable no-control-regex */
/** Typed or pasted text, without anything a terminal would act on. Tabs stay, because code needs them. */
export const plainInput = (text: string): string =>
  text
    .replace(/\x1b(?:\[[0-?]*[ -/]*[@-~]|[\]PX^_][^\x07\x1b]*(?:\x07|\x1b\\)?|.)?/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{100000}-\u{10fffd}]/gu, '');

export function insert({text, at}: Draft, added: string): Draft {
  const clean = plainInput(added);
  return {text: text.slice(0, at) + clean + text.slice(at), at: at + clean.length};
}

export interface DraftRow {
  text: string;
  start: number;
}

export interface DraftLayout {
  rows: DraftRow[];
  caret: {row: number; x: number};
}

const asTyped = (character: string) => (character === '\t' ? '    ' : character);

/** The draft in rows, and where the cursor is. Unlike printed text, no space is lost. */
export function layoutDraft({text, at}: Draft, width: number, show = asTyped): DraftLayout {
  const rows: DraftRow[] = [];
  let caret = {row: 0, x: 0};
  let row = '';
  let start = 0;
  let position = 0;
  /** Where the row can break: just after its last space. */
  let space: {length: number; position: number} | undefined;

  const place = () => {
    if (position === at) caret = {row: rows.length, x: Math.min(textWidth(row), width)};
  };
  const push = (shown: string, next: number) => {
    rows.push({text: shown.trimEnd(), start});
    row = row.slice(shown.length);
    start = next;
    space = undefined;
    // The cursor sat in the part that moved down.
    if (at >= next && at <= position && next < position) caret = {row: rows.length, x: textWidth(row.slice(0, shownLength(text.slice(next, at), show)))};
  };

  place();
  for (const character of splitCharacters(text)) {
    if (character === '\n') {
      push(row, position + 1);
      position += 1;
      place();
      continue;
    }
    // Something shown as more than one character, like a pasted block, can break anywhere.
    for (const piece of splitCharacters(show(character))) {
      if (textWidth(row) + textWidth(piece) > width && piece !== ' ' && row) {
        if (space) push(row.slice(0, space.length), space.position);
        else push(row, position);
      }
      row += piece;
    }
    position += character.length;
    if (character === ' ' || character === '\t') space = {length: row.length, position};
    place();
  }
  rows.push({text: row, start});
  return {rows, caret};
}

const shownLength = (text: string, show: (character: string) => string) => splitCharacters(text).map(show).join('').length;

/** One row up or down, staying as close to the same column as it can. Undefined when there's no row there. */
export function moveRow(draft: Draft, by: 1 | -1, width: number, goal?: number, show = asTyped): {draft: Draft; goal: number} | undefined {
  const {rows, caret} = layoutDraft(draft, width, show);
  const row = rows[caret.row + by];
  if (!row) return undefined;
  const wanted = goal ?? caret.x;
  const end = rows[caret.row + by + 1]?.start ?? draft.text.length + 1;
  let at = row.start;
  let x = 0;
  for (const character of splitCharacters(draft.text.slice(row.start, end - 1))) {
    const cells = textWidth(show(character));
    if (x + cells > wanted) break;
    x += cells;
    at += character.length;
  }
  return {draft: {text: draft.text, at}, goal: wanted};
}

/** The rows in view. The one with the cursor always is. */
export function useDraftRows(draft: Draft, width: number, maxRows: number, show?: (character: string) => string) {
  const {rows, caret} = layoutDraft(draft, width, show);
  const [lastTop, setTop] = useState(0);
  const top = Math.max(0, Math.min(Math.max(lastTop, caret.row - maxRows + 1), caret.row, rows.length - maxRows));
  if (top !== lastTop) setTop(top);
  const inView = rows.slice(top, top + maxRows).map(({text}) => text);
  return {rows: inView, above: top, below: rows.length - top - inView.length, caret: {x: caret.x, y: caret.row - top}};
}
