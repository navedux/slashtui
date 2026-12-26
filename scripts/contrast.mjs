// Is every colour of a theme readable? Prints a table. Exits with 1 when slash's full colours aren't.
// Other themes and the fixed 256 colours only get a warning.
// node scripts/contrast.mjs [theme file]...
import {pathToFileURL} from 'node:url';
import {slash} from '../packages/core/src/theme/slash.ts';

/** We never know what is behind the text, so a colour has to work on all of these. */
const backgrounds = {
  dark: {
    black: '#000000',
    'near black': '#0C0C0C',
    'VS Code': '#1F1F1F',
    'One Dark': '#282C34',
    'Solarized Dark': '#002B36',
    Dracula: '#282A36',
    'Tokyo Night': '#1A1B26',
    Nord: '#2E3440',
  },
  light: {
    white: '#FFFFFF',
    'VS Code': '#F8F8F8',
    GitHub: '#F6F8FA',
    'Solarized Light': '#FDF6E3',
    Gruvbox: '#FBF1C7',
  },
};
/** Lines and small marks. Everything else is read as words. */
const lines = ['subtle'];
/** Never words: what's empty in a bar, and the quiet shades of a chart. */
const shades = new Set(['track', 'accentLow', 'accentMid', 'accentBand', 'onAccent', 'onBand', 'selectionBand']);
const painted = {addBand: 'the added lines', removeBand: 'the removed lines', addWord: 'the added words', removeWord: 'the removed words'};

const steps = [0, 95, 135, 175, 215, 255];
/** The 256 colours: a cube of 6 by 6 by 6, then 24 greys. The first 16 are up to the person. */
function hexOf(value) {
  if (typeof value === 'string') return value.startsWith('#') ? value : undefined; // a style, like bold
  if (value === null || value < 16) return undefined;
  const cube = value - 16;
  const rgb =
    value < 232
      ? [steps[Math.floor(cube / 36)], steps[Math.floor(cube / 6) % 6], steps[cube % 6]]
      : Array(3).fill(8 + (value - 232) * 10);
  return '#' + rgb.map(part => part.toString(16).padStart(2, '0')).join('');
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(at => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** One row for each colour: the background it is hardest to read on, and how hard. */
export function measure(theme) {
  const rows = [];
  for (const mode of ['dark', 'light']) {
    for (const [index, level] of ['full', '256'].entries()) {
      const colors = Object.entries(theme[mode]).map(([role, row]) => [role, hexOf(row[index])]);
      const onBand = Object.fromEntries(colors).onBand;
      for (const [role, color] of colors) {
        if (!color || shades.has(role)) continue;
        const need = lines.includes(role) ? 3 : 4.5;
        const behind = painted[role] ? {[painted[role]]: onBand} : backgrounds[mode];
        const [where, ratio] = Object.entries(behind)
          .map(([name, other]) => [name, contrast(color, other)])
          .sort((a, b) => a[1] - b[1])[0];
        rows.push({theme: theme.name, mode, level, role, color, where, ratio: Number(ratio.toFixed(2)), need, ok: ratio >= need});
      }
    }
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = await Promise.all(process.argv.slice(2).map(file => import(pathToFileURL(file).href)));
  const themes = [slash, ...files.flatMap(file => Object.values(file))];
  const rows = themes.flatMap(measure);
  console.table(rows.map(({ok, ...row}) => ({...row, '': ok ? '' : 'TOO WEAK'})));
  if (rows.some(row => !row.ok && row.theme === 'slash' && row.level === 'full')) process.exitCode = 1;
}
