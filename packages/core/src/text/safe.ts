/* oxlint-disable no-control-regex */
import {textWidth} from './width.js';

// The pieces of an escape sequence.
const parameters = String.raw`[0-?]*[ -/]*`;
const payload = String.raw`[^\x07\x1b\x9c]*`; // what a title, a link or an image carries
const terminator = String.raw`(?:\x07|\x1b\\|\x9c)`;

/** A whole sequence. */
const sequence = new RegExp(
  [
    String.raw`\x1b\[${parameters}[@-~]`, // colours, moving the cursor, erasing
    String.raw`\x1b[\]PX^_]${payload}${terminator}`, // titles, links, the clipboard, images
    String.raw`\x1b[ -/]*[0-Z\\^-~]`, // two characters, like a full reset
  ].join('|'),
  'g',
);

/** The start of a sequence at the very end, because the rest hasn't arrived yet. Or half of a Windows line break. */
const unfinished = new RegExp(String.raw`(?:\x1b(?:\[${parameters}|[\]PX^_]${payload}\x1b?|[ -/]*)?|\r)$`);

const colorCode = /(\x1b\[[\d;:]*m)/;
const control = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g;
const directionChanging = /[\u202a-\u202e\u2066-\u2069]/g;

/** Everything nobody can see, and what reverses the reading direction. A joiner inside an emoji is fine. */
const invisible = new RegExp(
  [
    String.raw`[\x00-\x08\x0b-\x1f\x7f-\x9f\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u200b\u200c\u200e\u200f]`,
    String.raw`[\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0\u{e0000}-\u{e0fff}]`,
    String.raw`(?<!\p{Extended_Pictographic}[\ufe0f\u{1f3fb}-\u{1f3ff}]?)\u200d`,
    String.raw`\u200d(?!\p{Extended_Pictographic})`,
  ].join('|'),
  'gu',
);

export interface SafeOptions {
  /** Tool output may keep its colours. Hidden text never survives. */
  colors?: boolean;
  /** For a file: a tab stays a tab. On screen it becomes spaces. */
  tabs?: boolean;
  /** Approval cards: drop nothing, and show what's invisible as a mark, like ⟨U+202E⟩. For text that has fully arrived. */
  reveal?: boolean;
}

/** Text from a model, a tool, a file or the network, made safe to draw. */
export function safeText(text: string, {colors = false, tabs = false, reveal = false}: SafeOptions = {}): string {
  if (reveal) return expandTabs(text.replace(/\r\n/g, '\n').replace(invisible, mark));

  const isColor = (code: string) => colors && colorCode.test(code);
  const visible = text
    .replace(unfinished, '')
    .replace(sequence, code => (isColor(code) ? code : ''))
    .replace(/\r\n?/g, '\n')
    .replace(directionChanging, '');
  // Taking something out can join two halves into a new sequence. So everything between the colour codes loses its control characters last.
  const parts = visible.split(colorCode).map((part, i) => (i % 2 === 1 && colors ? withoutHidden(part) : part.replace(control, '')));
  const hasColors = parts.some((part, i) => i % 2 === 1 && part.startsWith('\x1b'));
  const safe = parts.join('');
  return (tabs ? safe : expandTabs(safe)) + (hasColors ? '\x1b[0m' : '');
}

/** The same, for a place that has one row. */
export const oneLine = (text: string): string => safeText(text).replaceAll(/\s*\n\s*/g, ' ');

const mark = (character: string) => `⟨U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}⟩`;

/** Drop "hidden" (8) from a colour code, stepping over the numbers that belong to 38, 48 and 58. */
function withoutHidden(code: string): string {
  const parts = code.slice(2, -1).split(';');
  const kept: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    if (part === '38' || part === '48' || part === '58') {
      const size = parts[i + 1] === '2' ? 5 : 3;
      kept.push(...parts.slice(i, i + size));
      i += size - 1;
    } else if (part === '' || Number(part.split(':')[0]) !== 8) kept.push(part);
  }
  return kept.length > 0 ? `\x1b[${kept.join(';')}m` : '';
}

function expandTabs(text: string): string {
  if (!text.includes('\t')) return text;
  const lines = text.split('\n').map(line => {
    let expanded = '';
    let column = 0;
    for (const part of line.split(/(\t)/)) {
      const piece = part === '\t' ? ' '.repeat(4 - (column % 4)) : part;
      expanded += piece;
      column += textWidth(piece);
    }
    return expanded;
  });
  return lines.join('\n');
}
