// A screen of the emulator as rows of HTML. A cell says what it means and not its colour, so one recording works in every theme.
import {defineTheme} from '../packages/core/dist/src/index.js';
import {roles} from '../packages/core/dist/src/theme/roles.js';

const painted = roles.filter(role => role !== 'text' && role !== 'selectionBand');
const first = 0x100000;
/** The same theme with a number for each role in the place of its colour. Bold and inverse stay, because they change what's drawn. */
export const probeOf = theme =>
  defineTheme({
    ...theme,
    dark: Object.fromEntries(painted.map((role, i) => [role, [typeof theme.dark[role][0] === 'number' || theme.dark[role][0]?.startsWith('#') ? `#${(first + i).toString(16)}` : theme.dark[role][0], null, null, 'plain']])),
  });

function roleOf(color) {
  const role = painted[color - first];
  if (!role) throw new Error(`A cell has the colour #${color.toString(16).padStart(6, '0')}, and that isn't from the theme`);
  return role;
}

const names = {'&': '&amp;', '<': '&lt;', '>': '&gt;'};
export const escape = text => text.replaceAll(/[&<>]/g, character => names[character]);
/** What someone reads in a row of HTML. */
export const textOf = row => row.replaceAll(/<[^>]+>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&').trimEnd();

/** Every row of the window, the empty ones too. With `cursor` it's drawn where it stands. */
export function rowsAsHtml(emulator, {cursor = false} = {}) {
  const {active} = emulator.buffer;
  return Array.from({length: emulator.rows}, (_, y) => rowAsHtml(active.getLine(active.baseY + y), cursor && y === active.cursorY ? active.cursorX : -1));
}

function rowAsHtml(line, cursorAt) {
  let html = '';
  let run = {look: '', text: ''};
  const close = () => {
    if (run.text) html += run.look ? `<span class="${run.look}">${escape(run.text)}</span>` : escape(run.text);
    run = {look: '', text: ''};
  };
  const isBlank = cell => !cell.getChars().trim() && cell.isBgDefault() && !cell.isInverse();
  let end = line.length;
  while (end > 0 && end > cursorAt + 1 && isBlank(line.getCell(end - 1))) end--;
  for (let x = 0; x < end; x++) {
    const cell = line.getCell(x);
    const width = cell.getWidth();
    if (width === 0) continue; // the second half of the one before
    const text = cell.getChars() || ' ';
    const look = [
      cell.isFgRGB() && `c-${roleOf(cell.getFgColor())}`,
      cell.isBgRGB() && `b-${roleOf(cell.getBgColor())}`,
      cell.isBold() && 'bold',
      cell.isItalic() && 'italic',
      cell.isUnderline() && 'under',
      cell.isStrikethrough() && 'strike',
      cell.isInverse() && 'inverse',
      x === cursorAt && 'cursor',
    ].filter(Boolean).join(' ');
    // A mark or a letter from another font can be wider or narrower there. It keeps the room it has in a terminal.
    if (width === 2 || !/^[\x20-\x7e\u2500-\u257f]$/.test(text)) {
      close();
      const all = [look, width === 2 && 'wide'].filter(Boolean).join(' ');
      html += `<i${all && ` class="${all}"`}>${escape(text)}</i>`;
      continue;
    }
    if (look !== run.look) close();
    run.look = look;
    run.text += text;
  }
  close();
  return html;
}

/** The rows on screen at one moment of a recording. */
export function screenAt({rows, text, frames}, at) {
  const screen = Array(rows).fill('');
  for (const [, ...changes] of frames.slice(0, at + 1)) for (let i = 0; i < changes.length; i += 2) screen[changes[i]] = text[changes[i + 1]];
  return screen;
}
