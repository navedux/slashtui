// Draws a terminal on a canvas. Lines, blocks and dots are drawn and not written, so they always touch, as in a good terminal.

/** Arms of a line: up, right, down, left. 1 is thin, 2 is heavy, 3 is double. */
const lines = {
  '─': [0, 1, 0, 1], '│': [1, 0, 1, 0], '┌': [0, 1, 1, 0], '┐': [0, 0, 1, 1], '└': [1, 1, 0, 0], '┘': [1, 0, 0, 1],
  '├': [1, 1, 1, 0], '┤': [1, 0, 1, 1], '┬': [0, 1, 1, 1], '┴': [1, 1, 0, 1], '┼': [1, 1, 1, 1],
  '━': [0, 2, 0, 2], '┃': [2, 0, 2, 0], '┏': [0, 2, 2, 0], '┓': [0, 0, 2, 2], '┗': [2, 2, 0, 0], '┛': [2, 0, 0, 2],
  '═': [0, 3, 0, 3], '║': [3, 0, 3, 0], '╔': [0, 3, 3, 0], '╗': [0, 0, 3, 3], '╚': [3, 3, 0, 0], '╝': [3, 0, 0, 3],
};
const corners = {'╭': [1, 1], '╮': [-1, 1], '╰': [1, -1], '╯': [-1, -1]};
/** Which quarters are full: top left, top right, bottom left, bottom right. */
const quarters = {'▘': '1000', '▝': '0100', '▖': '0010', '▗': '0001', '▚': '1001', '▞': '0110', '▛': '1110', '▜': '1101', '▙': '1011', '▟': '0111', '▀': '1100', '▐': '0101'};
const rounds = {'·': 0.09, '•': 0.2, '●': 0.42, '○': 0.36, '◎': 0.36};
/** Where the eight dots of a braille sign are, in the order of its bits. */
const dots = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [0, 3], [1, 3]];

/** Draws one sign, or says it can't. x, y, w and h are the cell in real pixels. */
function drawSign(at, sign, x, y, w, h, pixel, isInField) {
  const box = (left, top, width, height) => {
    const [a, b] = [Math.round(left), Math.round(top)];
    at.fillRect(a, b, Math.max(1, Math.round(left + width) - a), Math.max(1, Math.round(top + height) - b));
  };
  const path = (...points) => {
    at.beginPath();
    for (const [px, py] of points) at.lineTo(px, py);
  };
  const [cx, cy] = [x + w / 2, y + h / 2];
  const thin = Math.max(1, Math.round(pixel * 1.1));
  const code = sign.codePointAt(0);

  if (lines[sign]) {
    const [up, right, down, left] = lines[sign];
    const kind = Math.max(up, right, down, left);
    const wide = kind === 2 ? thin * 2.4 : thin;
    for (const off of kind === 3 ? [-thin * 1.5, thin * 1.5] : [0]) {
      const [vx, vy] = [cx - wide / 2 + off, cy - wide / 2 + off];
      if (up) box(vx, y, wide, h / 2 + wide / 2 + Math.abs(off));
      if (down) box(vx, vy, wide, y + h - vy);
      if (left) box(x, vy, w / 2 + wide / 2 + Math.abs(off), wide);
      if (right) box(vx, vy, x + w - vx, wide);
    }
    return true;
  }
  if (corners[sign]) {
    const [right, down] = corners[sign];
    const [mx, my] = [Math.round(cx - thin / 2) + thin / 2, Math.round(cy - thin / 2) + thin / 2];
    const bend = w / 2;
    at.lineWidth = thin;
    at.beginPath();
    at.moveTo(mx, down > 0 ? y + h : y);
    at.lineTo(mx, my + bend * down);
    at.quadraticCurveTo(mx, my, mx + bend * right, my);
    at.lineTo(right > 0 ? x + w : x, my);
    at.stroke();
    return true;
  }
  if (quarters[sign]) {
    const [lefts, tops] = [[x, cx, x + w], [y, cy, y + h]];
    [...quarters[sign]].forEach((on, i) => {
      const [column, row] = [i % 2, Math.floor(i / 2)];
      if (on === '1') box(lefts[column], tops[row], lefts[column + 1] - lefts[column], tops[row + 1] - tops[row]);
    });
    return true;
  }
  if (rounds[sign]) {
    at.beginPath();
    at.arc(cx, cy, Math.max(rounds[sign] * w, 0.7 * pixel), 0, 7);
    if ('○◎'.includes(sign)) {
      at.lineWidth = Math.max(1, w * 0.12);
      at.stroke();
      at.beginPath();
      at.arc(cx, cy, w * 0.14, 0, 7);
    }
    if (sign !== '○') at.fill();
    return true;
  }
  if (code >= 0x2581 && code <= 0x2588) box(x, y + h - (h * (code - 0x2580)) / 8, w, (h * (code - 0x2580)) / 8);
  else if (code >= 0x2589 && code <= 0x258f) box(x, y, (w * (0x2590 - code)) / 8, h);
  else if (code >= 0x2800 && code <= 0x28ff) {
    for (const [bit, [dx, dy]] of dots.entries()) {
      if (!((code - 0x2800) & (1 << bit))) continue;
      at.beginPath();
      at.arc(x + w * (dx / 2 + 0.25), y + h * (dy / 4 + 0.125), Math.max(pixel, w * 0.165), 0, 7);
      at.fill();
    }
  } else if ('░▒▓'.includes(sign)) {
    // Shades are dots too, and they go on from cell to cell.
    const size = w / 6;
    const rows = Math.round(h / size);
    const isOn = {'░': (i, j) => j % 2 === 0 && (i + j) % 4 === 0, '▒': (i, j) => (i + j) % 2 === 0, '▓': (i, j) => j % 2 !== 0 || (i + j / 2) % 2 !== 0}[sign];
    for (let j = 0; j < rows; j++) for (let i = 0; i < 6; i++) if (isOn(i, j)) at.fillRect(x + i * size, y + (j * h) / rows, Math.ceil(size * 0.9), Math.ceil((h / rows) * 0.9));
  } else if (sign === '╱') {
    at.save();
    at.beginPath();
    at.rect(x, y, w, h);
    at.clip();
    at.lineWidth = Math.max(1, w * 0.15);
    at.beginPath();
    for (const step of [-1, 0, 1]) {
      at.moveTo(x + (step - 0.5) * w, y + h * 1.5);
      at.lineTo(x + (step + 1.5) * w, y - h * 0.5);
    }
    at.stroke();
    at.restore();
  } else if (sign === '■') {
    const size = w * (isInField ? 1.5 : 1.02);
    box(cx - size / 2, cy - size / 2, size, size);
  } else if (sign === '▮') box(x + w * 0.12, y + h * 0.14, w * 0.6, h * 0.72);
  else if (sign === '⬢') {
    path(...Array.from({length: 6}, (_, i) => [cx + w * 0.72 * Math.sin((i * Math.PI) / 3), cy - w * 0.72 * Math.cos((i * Math.PI) / 3)]));
    at.fill();
  } else if (sign === '□') {
    const line = Math.max(1, Math.round(pixel));
    const size = w * 1.02 - line;
    at.lineWidth = line;
    at.strokeRect(cx - size / 2, cy - size / 2, size, size);
  } else return false;
  return true;
}

const basic = ['#000000', '#cd3131', '#0dbc79', '#e5e510', '#2472c8', '#bc3fbc', '#11a8cd', '#e5e5e5', '#666666', '#f14c4c', '#23d18b', '#f5f543', '#3b8eea', '#d670d6', '#29b8db', '#ffffff'];
function colorOf(index) {
  if (index < 16) return basic[index];
  if (index > 231) return `rgb(${Array(3).fill(8 + (index - 232) * 10)})`;
  return `rgb(${[36, 6, 1].map(step => Math.floor((index - 16) / step) % 6).map(level => (level ? 55 + level * 40 : 0))})`;
}
/** Squares with a cell between them are a field, like a year of days. Those are bigger than the mark in front of a row. */
const isInField = (line, x) => [-8, -6, -4, -2, 2, 4, 6, 8].filter(by => line.getCell(x + by)?.getChars() === '■').length > 3;
const inHex = number => `#${number.toString(16).padStart(6, '0')}`;

/** How big one cell is on the page, for a size of text. */
export const cellOf = size => ({width: size * 0.6, height: Math.round(size * 1.34)});

/** Draws the first `rows` rows of the window. */
export function paint(canvas, terminal, {rows, size, colors, font}) {
  const pixel = Math.min(3, globalThis.devicePixelRatio || 1);
  const cell = cellOf(size);
  const [w, h] = [cell.width * pixel, cell.height * pixel];
  // A tick or a square is wider than its cell. With room at both sides the ones at the edge are whole.
  const edge = Math.ceil(w / 2);
  const [width, height] = [Math.round(terminal.columns * w) + 2 * edge, Math.round(rows * h)];
  if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, {width, height});
  canvas.style.width = `${width / pixel}px`;
  canvas.style.translate = `${-edge / pixel}px`;
  canvas.style.height = `${rows * cell.height}px`;
  const at = canvas.getContext('2d');
  at.setTransform(1, 0, 0, 1, edge, 0);
  at.clearRect(-edge, 0, width, height);
  at.textAlign = 'center';
  const {cursor} = terminal;
  for (let y = 0; y < rows; y++) {
    const line = terminal.line(y);
    for (let x = 0; line && x < terminal.columns; x++) {
      const now = line.getCell(x);
      const cells = now?.getWidth();
      if (!cells) continue; // the second half of the one before
      const own = now.isFgRGB() ? inHex(now.getFgColor()) : now.isFgPalette() ? colorOf(now.getFgColor()) : colors.text;
      const behind = now.isBgRGB() ? inHex(now.getBgColor()) : now.isBgPalette() ? colorOf(now.getBgColor()) : undefined;
      const [front, back] = now.isInverse() ? [behind ?? colors.background, own] : [own, behind];
      const [left, top] = [x * w, y * h];
      // To where the next cell begins, to the last digit. Otherwise a line of the page can stand between the two.
      const across = (x + cells) * w - left;
      if (back) {
        at.fillStyle = back;
        at.fillRect(Math.round(left), Math.round(top), Math.round(left + across) - Math.round(left), Math.round(top + h) - Math.round(top));
      }
      const sign = now.getChars();
      if (!sign.trim() && !now.isUnderline()) continue;
      at.fillStyle = front;
      at.strokeStyle = front;
      at.globalAlpha = now.isDim() ? 0.6 : 1;
      if (sign.trim() && !drawSign(at, sign, left, top, across, h, pixel, sign === '■' && isInField(line, x))) {
        at.font = `${now.isItalic() ? 'italic ' : ''}${now.isBold() ? 600 : 400} ${size * pixel}px ${font}`;
        at.fillText(sign, left + across / 2, top + h / 2 + size * pixel * 0.345);
      }
      for (const under of [now.isUnderline() && 0.86, now.isStrikethrough() && 0.52]) if (under) at.fillRect(left, Math.round(top + h * under), across, Math.max(1, Math.round(pixel)));
      at.globalAlpha = 1;
    }
  }
  if (cursor && cursor.y < rows) {
    at.fillStyle = colors.text;
    at.fillRect(Math.round(cursor.x * w), Math.round(cursor.y * h + h * 0.1), Math.round(2 * pixel), Math.round(h * 0.8));
  }
}
