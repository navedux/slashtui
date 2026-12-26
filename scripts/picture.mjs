// Turns what the terminal emulator shows into HTML, cell by cell, with its colours.
export const windows = {
  dark: {background: '#101010', foreground: '#E4E4E4'},
  light: {background: '#FFFFFF', foreground: '#1C1C1C'},
};
export const sixteen = {
  dark: ['#000000', '#cd3131', '#0dbc79', '#e5e510', '#2472c8', '#bc3fbc', '#11a8cd', '#e5e5e5', '#666666', '#f14c4c', '#23d18b', '#f5f543', '#3b8eea', '#d670d6', '#29b8db', '#e5e5e5'],
  light: ['#000000', '#cd3131', '#107c10', '#949800', '#0451a5', '#bc05bc', '#0598bc', '#555555', '#666666', '#cd3131', '#14ce14', '#b5ba00', '#0451a5', '#bc05bc', '#0598bc', '#a5a5a5'],
};

function paletteColor(index, appearance) {
  if (index < 16) return sixteen[appearance][index];
  if (index >= 232) return `rgb(${Array(3).fill((index - 232) * 10 + 8).join()})`;
  const steps = [0, 95, 135, 175, 215, 255];
  const at = index - 16;
  return `rgb(${[Math.floor(at / 36), Math.floor(at / 6) % 6, at % 6].map(step => steps[step]).join()})`;
}

const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/** The rows of the window, or of everything with `history`. Empty rows at the end are left out. */
export function terminalHtml(emulator, {appearance = 'dark', history = true, cursor = true} = {}) {
  const buffer = emulator.buffer.active;
  const rows = [];
  for (let y = history ? 0 : buffer.baseY; y < buffer.length; y++) {
    const line = buffer.getLine(y);
    let html = '';
    let run = {style: undefined, text: ''};
    const close = () => {
      if (run.text) html += run.style ? `<span style="${run.style}">${escape(run.text)}</span>` : escape(run.text);
      run = {style: undefined, text: ''};
    };
    let end = emulator.cols;
    const isBlank = cell => !cell?.getChars().trim() && cell?.isBgDefault() && !cell.isInverse();
    while (end > 0 && isBlank(line.getCell(end - 1))) end--;
    const hasCursor = cursor && y === buffer.baseY + buffer.cursorY;
    for (let x = 0; x < Math.max(end, hasCursor ? buffer.cursorX + 1 : 0); x++) {
      const cell = line.getCell(x);
      const width = cell?.getWidth() ?? 1;
      if (width === 0) continue;
      const color = (kind, isDefault, isRgb, value) => (isDefault ? undefined : isRgb ? `#${value.toString(16).padStart(6, '0')}` : paletteColor(value, appearance));
      let front = color('fg', cell.isFgDefault(), cell.isFgRGB(), cell.getFgColor());
      let back = color('bg', cell.isBgDefault(), cell.isBgRGB(), cell.getBgColor());
      if (cell.isInverse()) [front, back] = [back ?? windows[appearance].background, front ?? windows[appearance].foreground];
      const chars = cell.getChars() || ' ';
      // Other characters may come from another font, so each keeps its own cells.
      const isPlain = /^[\x20-\x7e\u2500-\u259f]$/.test(chars) && width === 1;
      const isCursor = hasCursor && x === buffer.cursorX;
      const style = [
        front && `color:${front}`,
        back && `background:${back}`,
        cell.isBold() && 'font-weight:700',
        cell.isDim() && 'opacity:.62',
        cell.isItalic() && 'font-style:italic',
        (cell.isUnderline() || cell.isStrikethrough()) && `text-decoration:${[cell.isUnderline() && 'underline', cell.isStrikethrough() && 'line-through'].filter(Boolean).join(' ')}`,
        !isPlain && `display:inline-block;width:${width}ch;text-align:center`,
        isCursor && `box-shadow:inset 0 0 0 100px color-mix(in srgb, ${windows[appearance].foreground} 45%, transparent)`,
      ].filter(Boolean).join(';');
      if (!isPlain || isCursor || style !== run.style) close();
      run.style = style;
      run.text += chars;
      if (!isPlain || isCursor) close();
    }
    close();
    rows.push(html);
  }
  while (rows.length > 0 && !rows.at(-1)) rows.pop();
  return rows.map(row => `<div>${row || ' '}</div>`).join('');
}

export const styles = `
.terminal{font:13px/16px Menlo,Consolas,"DejaVu Sans Mono",monospace;font-variant-ligatures:none;white-space:pre;padding:14px 16px;border-radius:8px;width:max-content;box-shadow:0 0 0 1px rgb(0 0 0/.08),0 1px 2px rgb(0 0 0/.05)}
.terminal div{height:16px}
`;

export function panelHtml({title, note = '', html, appearance = 'dark', columns}) {
  const {background, foreground} = windows[appearance];
  return `<section><h2>${escape(title)}</h2>${note && `<p>${escape(note)}</p>`}<div class="terminal" style="background:${background};color:${foreground};min-width:${columns}ch">${html}</div></section>`;
}

export function pageHtml(panels, {columns = 1} = {}) {
  return `<!doctype html><meta charset="utf-8"><title>shots</title><style>${styles}
body{margin:0;background:#EFEEEC;color:#1c1c1c;font:14px/1.45 -apple-system,system-ui,sans-serif}
main{display:grid;grid-template-columns:repeat(${columns},max-content);gap:28px 36px;padding:32px;width:max-content;align-items:start}
h2{font-size:14px;font-weight:600;margin:0 0 8px}p{margin:-6px 0 8px;color:#5b5a57}</style><main>${panels.join('')}</main>`;
}
