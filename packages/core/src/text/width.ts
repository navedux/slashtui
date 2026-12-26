import stringWidth from 'string-width';

const graphemes = new Intl.Segmenter(undefined, {granularity: 'grapheme'});

/** The characters a person sees. An emoji made of several code points is one of them. */
export const splitCharacters = (text: string): string[] => Array.from(graphemes.segment(text), part => part.segment);

/** Cells the text takes on screen. */
export const textWidth = (text: string): number => stringWidth(text);

export interface Row {
  text: string;
  /** Position in the source just after this row, line break included. */
  end: number;
}

/** Wrap at spaces, and inside a word only when it doesn't fit on a row of its own. Every source character belongs to exactly one row. */
export function wrapText(text: string, width: number): Row[] {
  const rows: Row[] = [];
  let at = 0;
  let row = '';
  let rowWidth = 0;
  let lastSpace = 0; // where the row can break

  const push = (length: number, lineBreak = 0) => {
    rows.push({text: row.slice(0, length).trimEnd(), end: at - (row.length - length) + lineBreak});
    row = row.slice(length);
    rowWidth = textWidth(row);
    lastSpace = 0;
  };

  for (const character of splitCharacters(text)) {
    if (character === '\n' || character === '\r\n') {
      push(row.length, character.length);
      at += character.length;
      continue;
    }
    const cells = textWidth(character);
    // Spaces may hang over the edge. They are cut off anyway.
    if (rowWidth + cells > width && character !== ' ' && row) push(lastSpace || row.length);
    row += character;
    rowWidth += cells;
    at += character.length;
    if (character === ' ') lastSpace = row.length;
  }
  push(row.length);
  return rows;
}

export interface TruncateOptions {
  position?: 'end' | 'middle';
  ascii?: boolean;
}

/** The longest beginning (or end) of `characters` that fits. */
function fitting(characters: readonly string[], cells: number): string[] {
  const kept: string[] = [];
  let used = 0;
  for (const character of characters) {
    used += textWidth(character);
    if (used > cells) break;
    kept.push(character);
  }
  return kept;
}

/** Cut or filled up with spaces, so it takes exactly this many cells. */
export function padText(text: string, width: number, options?: TruncateOptions): string {
  const cut = truncateText(text, width, options);
  return cut + ' '.repeat(Math.max(0, width - textWidth(cut)));
}

/** Cut text to a width, with a mark where something is missing. Never splits a character. */
export function truncateText(text: string, width: number, {position = 'end', ascii = false}: TruncateOptions = {}): string {
  if (textWidth(text) <= width) return text;
  const mark = ascii ? '...' : '…';
  const room = width - textWidth(mark);
  if (room < 0) return mark.slice(0, Math.max(0, width));
  const characters = splitCharacters(text);
  if (position === 'end') return fitting(characters, room).join('') + mark;
  const tail = fitting(characters.toReversed(), Math.floor(room / 2)).toReversed().join('');
  return fitting(characters, room - textWidth(tail)).join('') + mark + tail;
}
