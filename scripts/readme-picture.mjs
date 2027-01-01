// The two pictures in the README, dark and light: the agent's screen at its first question, drawn from real output.
//   pnpm picture [--out folder]
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {slash} from '../packages/core/dist/src/index.js';

const root = join(import.meta.dirname, '..');
const [width, height, pad] = [8, 17, 20];
const windows = Object.fromEntries(['dark', 'light'].map(side => [side, {ground: slash.window[side].background, ink: slash.window[side].text, line: {dark: '#2B2B2B', light: '#DEDEDB'}[side]}]));

/** Lines are drawn and not typed, so they close in every font. */
const lines = {
  '─': (x, y) => `M${x} ${y + height / 2}h${width}`,
  '│': (x, y) => `M${x + width / 2} ${y}v${height}`,
  '╭': (x, y) => `M${x + width / 2} ${y + height}v${-height / 2 + 4}q0-4 4-4`,
  '╮': (x, y) => `M${x} ${y + height / 2}q4 0 4 4v${height / 2 - 4}`,
  '╰': (x, y) => `M${x + width / 2} ${y}v${height / 2 - 4}q0 4 4 4`,
  '╯': (x, y) => `M${x + width / 2} ${y}v${height / 2 - 4}q0 4-4 4`,
};

/** The squares are a bit different in every font, so they are drawn too. */
const signs = {
  '■': (x, y, color) => `<path fill="${color}" d="M${x} ${y + 4}h8v8h-8z"/>`,
  '□': (x, y, color) => `<path fill="none" stroke="${color}" d="M${x + 0.5} ${y + 4.5}h7v7h-7z"/>`,
};

function draw(rows, appearance) {
  const {ground, ink, line} = windows[appearance];
  const colorOf = role => slash[appearance][role][0] ?? ink;
  const [bands, frames, words] = [[], new Map(), []];
  for (const [i, row] of rows.entries()) {
    const y = pad + i * height;
    let x = pad;
    for (const [, tag, look = '', marked, plain] of row.matchAll(/<(span|i)(?: class="([^"]*)")?>([^<]*)<\/\1>|([^<]+)/g)) {
      const text = marked ?? plain;
      const roleOf = kind => new RegExp(`(?:^| )${kind}-(\\w+)`).exec(look)?.[1];
      const color = roleOf('c') ? colorOf(roleOf('c')) : ink;
      const cells = [...text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')];
      const step = width * (/(?:^| )wide/.test(look) ? 2 : 1);
      if (roleOf('b')) {
        // One piece per row, or thin lines show between them at some sizes.
        const [fill, last] = [colorOf(roleOf('b')), bands.at(-1)];
        if (last?.fill === fill && last.y === y && last.x + last.width === x) last.width += cells.length * step;
        else bands.push({x, y, width: cells.length * step, height, fill});
      }
      const style = `fill="${color}"${/(?:^| )bold/.test(look) ? ' font-weight="700"' : ''}`;
      if (/(?:^| )side/.test(look)) {
        // The side of a button is half a row. A quiet button's is a darker shade of its face, in both windows.
        const isQuiet = /(?:^| )dim/.test(look);
        bands.push({x, y, width: cells.length * step, height: height / 2, fill: isQuiet && appearance === 'light' ? colorOf('track') : color, opacity: isQuiet && appearance === 'dark' ? 0.6 : 1});
      } else if (signs[text]) words.push(signs[text](x, y, color));
      else if (tag === 'i') words.push(`<text x="${x + step / 2}" y="${y + 13}" text-anchor="middle" ${style}>${text}</text>`);
      else {
        for (const [at, cell] of cells.entries()) if (lines[cell]) frames.set(color, (frames.get(color) ?? '') + lines[cell](x + at * width, y));
        const typed = cells.map(cell => (/[\u2500-\u257f]/.test(cell) ? ' ' : cell)).join('');
        for (const {0: word, index} of typed.matchAll(/\S+/g)) {
          const safe = word.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
          words.push(`<text x="${x + index * width}" y="${y + 13}" textLength="${word.length * width}" ${style}>${safe}</text>`);
        }
        const unknown = cells.find(cell => /[\u2500-\u257f]/.test(cell) && !lines[cell]);
        if (unknown) throw new Error(`Nobody has drawn ${unknown} yet`);
      }
      x += cells.length * step;
    }
  }
  const [w, h] = [80 * width + 2 * pad, rows.length * height + 2 * pad];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="An agent asks before it edits a file">
<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="10" fill="${ground}" stroke="${line}"/>
${bands.map(band => `<rect x="${band.x}" y="${band.y}" width="${band.width}" height="${band.height}" fill="${band.fill}"${band.opacity < 1 ? ` opacity="${band.opacity}"` : ''}/>`).join('\n')}
<g fill="none" stroke-width="1.2">${Array.from(frames, ([color, path]) => `<path stroke="${color}" d="${path}"/>`).join('')}</g>
<g font-family="Menlo,Consolas,'DejaVu Sans Mono',monospace" font-size="13.28">
${words.join('\n')}
</g>
</svg>
`;
}

const {values} = parseArgs({options: {out: {type: 'string', default: join(root, 'apps/docs/site')}}});
const folder = mkdtempSync(join(tmpdir(), 'slashtui-look-'));
execFileSync('node', [join(root, 'scripts/clips.mjs'), 'agent-turn', '--out', folder], {stdio: 'ignore'});
const rows = JSON.parse(readFileSync(join(folder, 'agent-turn.json'), 'utf8')).normal.screen;
// The same room above the first row as under the last one
const first = rows.findIndex(Boolean);
for (const appearance of ['dark', 'light']) writeFileSync(join(values.out, `readme-${appearance}.svg`), draw(rows.slice(first), appearance));
