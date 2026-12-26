import type {ColorRow, Role} from './roles.js';

type Hex = `#${string}`;

/** A theme in eleven colours. The shades between them are worked out. */
export interface ThemeColors {
  /** The background it's made for. Your app never paints it: that's the person's own. */
  background: Hex;
  /** Only for previews too. */
  text: Hex;
  muted: Hex;
  subtle: Hex;
  accent: Hex;
  success: Hex;
  warning: Hex;
  danger: Hex;
  info: Hex;
  keyword: Hex;
  string: Hex;
}

const parts = (hex: string) => [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));

/** `share` of the way from one colour to another. */
export function mix(from: string, to: string, share: number): Hex {
  const other = parts(to);
  return `#${parts(from).map((part, i) => Math.round(part + (other[i]! - part) * share).toString(16).padStart(2, '0')).join('')}`.toUpperCase() as Hex;
}

function luminance(hex: string): number {
  const [r, g, b] = parts(hex).map(part => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
export function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high! + 0.05) / (low! + 0.05);
}
export const isDark = (hex: string): boolean => contrast(hex, '#FFFFFF') > contrast(hex, '#000000');

const steps = [0, 95, 135, 175, 215, 255];
/** The closest of the 256 colours every terminal draws the same: a cube of 6 by 6 by 6, and 24 greys. */
export function near256(hex: string): number {
  const wanted = parts(hex);
  const far = (color: number[]) => color.reduce((sum, part, i) => sum + (part - wanted[i]!) ** 2, 0);
  const at = wanted.map(part => steps.reduce((best, step, i) => (Math.abs(step - part) < Math.abs(steps[best]! - part) ? i : best), 0));
  const grey = Math.max(0, Math.min(23, Math.round((wanted.reduce((sum, part) => sum + part, 0) / 3 - 8) / 10)));
  const isGrey = far(Array<number>(3).fill(8 + grey * 10)) < far(at.map(i => steps[i]!));
  return isGrey ? 232 + grey : 16 + 36 * at[0]! + 6 * at[1]! + at[2]!;
}

type Colors = Record<Role, ColorRow>;
/** The same in fewer colours, from the theme it stands on. */
const row = (color: Hex, base: ColorRow): ColorRow => [color, near256(color), base[2], base[3]];

/** Every shade of one bright colour. Where it can't be read as text, the text goes darker or lighter and the band keeps it. */
export function accentRows(accent: Hex, background: string, base: Colors): Partial<Colors> {
  const away = isDark(background) ? '#FFFFFF' : '#000000';
  let text = accent;
  for (let share = 0.1; contrast(text, background) < 4.5 && share <= 1; share += 0.1) text = mix(accent, away, share);
  const colors = {
    accent: text,
    accentLow: mix(background, accent, 0.34),
    accentMid: mix(background, accent, 0.68),
    accentBand: accent,
    onAccent: contrast(accent, '#101010') >= 4.5 ? '#101010' : '#FFFFFF',
  } as const;
  return Object.fromEntries(Object.entries(colors).map(([role, color]) => [role, row(color, base[role as Role])]));
}

export function paletteRows(palette: ThemeColors, base: Colors): Colors {
  const {background, text, muted, subtle, accent, success, warning, danger, info, keyword, string} = palette;
  const colors: Partial<Record<Role, Hex>> = {
    muted, subtle, success, warning, danger, info, keyword, string,
    link: info,
    code: string,
    comment: muted,
    function: info,
    addBand: mix(background, success, 0.18),
    removeBand: mix(background, danger, 0.2),
    addWord: mix(background, success, 0.36),
    removeWord: mix(background, danger, 0.38),
    onBand: text,
    selectionBand: mix(background, text, 0.13),
    track: mix(background, text, 0.24),
  };
  return {
    ...base,
    ...Object.fromEntries(Object.entries(colors).map(([role, color]) => [role, row(color, base[role as Role])])),
    ...accentRows(accent, background, base),
  };
}
