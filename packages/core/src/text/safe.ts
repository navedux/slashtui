/* oxlint-disable no-control-regex */
import {textWidth} from './width.js';

// The pieces of an escape sequence. Every kind also has a form that starts with one character from \x80 to \x9f.
const parameters = String.raw`[0-?]*[ -/]*`;
const payload = String.raw`[^\x07\x1b\x9c]*`; // what a title, a link or an image carries
const terminator = String.raw`(?:\x07|\x1b\\|\x9c)`;

/** A whole sequence. */
const sequence = new RegExp(
  [
    String.raw`\x1b\[${parameters}[@-~]`, // colours, moving the cursor, erasing
    String.raw`\x1b[\]PX^_]${payload}${terminator}`, // titles, links, the clipboard, images
    String.raw`\x1b[ -/]*[0-Z\\^-~]`, // two characters, like a full reset
    String.raw`\x9b${parameters}[@-~]`,
    String.raw`[\x90\x98\x9d-\x9f]${payload}${terminator}`,
  ].join('|'),
  'g',
);

/** The start of a sequence at the very end, because the rest hasn't arrived yet. */
const unfinished = new RegExp(
  '(?:' +
    [
      String.raw`\x1b(?:\[${parameters}|[\]PX^_]${payload}\x1b?|[ -/]*)?`,
      String.raw`\x9b${parameters}`,
      String.raw`[\x90\x98\x9d-\x9f]${payload}\x1b?`,
      String.raw`\r`, // half of a Windows line break
    ].join('|') +
    ')$',
);

/** Characters nobody can see, and ones that reverse the reading direction. */
const invisible =
  /\u00ad|\u034f|\u061c|[\u115f\u1160]|[\u17b4\u17b5]|[\u180b-\u180f]|\u200b|[\u200e\u200f]|[\u202a-\u202e]|[\u2060-\u206f]|\u3164|\ufeff|\uffa0|[\u{e0000}-\u{e0fff}]/gu;
const directionChanging = /[\u202a-\u202e\u2066-\u2069]/g;

const control = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/g;
const controlExceptEscape = /[\x00-\x08\x0b-\x1a\x1c-\x1f\x7f-\x9f]/g;

export interface SafeOptions {
  /** Tool output may keep its colours. Hidden text never survives. */
  colors?: boolean;
  /** Approval cards: show invisible and direction-changing characters as marks. */
  reveal?: boolean;
}

/** Text from a model, a tool, a file or the network, made safe to draw. */
export function safeText(text: string, {colors = false, reveal = false}: SafeOptions = {}): string {
  let hasColors = false;
  let safe = text.replace(unfinished, '').replace(sequence, code => {
    const style = colors ? /^\x1b\[([\d;:]*)m$/.exec(code) : null;
    if (!style) return '';
    hasColors = true;
    return withoutHidden(style[1] ?? '');
  });
  safe = safe.replace(/\r\n?/g, '\n');
  safe = reveal ? safe.replace(invisible, mark) : safe.replace(directionChanging, '');
  safe = safe.replace(colors ? controlExceptEscape : control, '');
  return expandTabs(safe) + (hasColors ? '\x1b[0m' : '');
}

const mark = (character: string) => `⟨U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}⟩`;

/** Drop "hidden" (8) from a colour code, stepping over the numbers that belong to 38, 48 and 58. */
function withoutHidden(codes: string): string {
  const parts = codes.split(';');
  const kept: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const code = parts[i]!;
    if (code === '38' || code === '48' || code === '58') {
      const size = parts[i + 1] === '2' ? 5 : 3;
      kept.push(...parts.slice(i, i + size));
      i += size - 1;
    } else if (code === '' || Number(code) !== 8) kept.push(code);
  }
  return kept.length > 0 ? `\x1b[${kept.join(';')}m` : '';
}

function expandTabs(text: string): string {
  if (!text.includes('\t')) return text;
  const lines = text.split('\n').map(line => {
    let expanded = '';
    for (const part of line.split(/(\t)/)) expanded += part === '\t' ? ' '.repeat(4 - (textWidth(expanded) % 4)) : part;
    return expanded;
  });
  return lines.join('\n');
}
