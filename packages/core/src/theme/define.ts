import {accentRows, isDark, paletteRows, type ThemeColors} from './palette.js';
import {isStyle, roles, type Border, type ColorRow, type Density, type IconName, type Role, type SpinnerName} from './roles.js';
import {slash, spinners} from './slash.js';

type Side = 'dark' | 'light';
interface Spinner {
  frames: readonly string[];
  ascii: readonly string[];
}

export interface Room {
  /** Empty cells inside a frame, left and right. */
  pad: 0 | 1;
  /** Empty rows between two entries. */
  gap: 0 | 1;
}

/** A whole theme, with nothing left out. */
export interface Theme {
  name: string;
  dark: Record<Role, ColorRow>;
  light: Record<Role, ColorRow>;
  /** The window it was made in. An app never paints someone's terminal, so only previews use this. */
  window: Record<Side, {background: string; text: string}>;
  border: Border;
  /** Text and frames stop here in a wide window. */
  maxWidth: number;
  density: Record<Density, Room>;
  icons: Record<IconName, readonly [unicode: string, ascii: string]>;
  spinner: Spinner;
}

/** Only what differs from the theme it stands on. */
export interface ThemeInput {
  name: string;
  /** The theme it stands on. Without it, slash. */
  extends?: Theme;
  /** The one bright colour. Its shades and the text on it are worked out. */
  accent?: `#${string}`;
  /** A whole theme in eleven colours. It's for the dark side when its background is dark, else for the light one. */
  palette?: ThemeColors;
  dark?: Partial<Record<Role, ColorRow>>;
  light?: Partial<Record<Role, ColorRow>>;
  border?: Border;
  maxWidth?: number;
  density?: Partial<Record<Density, Room>>;
  icons?: Partial<Record<IconName, readonly [unicode: string, ascii: string]>>;
  spinner?: SpinnerName | Spinner;
}

/** Make your own theme. Whatever you leave out comes from the one it stands on, so one changed colour is one line. */
export function defineTheme(input: ThemeInput): Theme {
  const base = input.extends ?? slash;
  const {name, accent, palette, spinner = base.spinner} = input;
  check(input.dark);
  check(input.light);
  if (accent) checkHex('accent', accent);
  for (const [color, value] of Object.entries(palette ?? {})) checkHex(`palette.${color}`, value);
  if (typeof spinner === 'string' && !spinners[spinner]) throw new Error(`"${spinner}" is not a spinner. Use square, dots, bars, corner or pulse.`);

  const own = palette && (isDark(palette.background) ? 'dark' : 'light');
  const window = {...base.window, ...(own && {[own]: {background: palette.background, text: palette.text}})};
  const side = (mode: Side) => ({
    ...(palette && own === mode ? paletteRows(palette, base[mode]) : base[mode]),
    ...(accent && accentRows(accent, window[mode].background, base[mode])),
    ...input[mode],
  });
  return {
    name,
    dark: side('dark'),
    light: side('light'),
    window,
    border: input.border ?? base.border,
    maxWidth: input.maxWidth ?? base.maxWidth,
    density: {...base.density, ...input.density},
    icons: {...base.icons, ...input.icons},
    spinner: typeof spinner === 'string' ? spinners[spinner] : spinner,
  };
}

const isHex = (value: unknown) => /^#[\da-f]{6}$/i.test(String(value));
function checkHex(what: string, value: unknown): void {
  if (!isHex(value)) throw new Error(`${what}: "${String(value)}" is not a colour like "#FF5C00".`);
}

/** A wrong value would only show up as missing colour, somewhere, in someone else's terminal. */
function check(colors: Partial<Record<Role, ColorRow>> = {}): void {
  for (const [role, row] of Object.entries(colors)) {
    if (!roles.includes(role as Role)) throw new Error(`"${role}" is not a role. Roles are: ${roles.join(', ')}.`);
    for (const value of row.slice(0, 2)) {
      if (typeof value === 'number' ? Number.isInteger(value) && value >= 0 && value <= 255 : value === null || isStyle(value) || isHex(value)) continue;
      throw new Error(typeof value === 'number' ? `${role}: ${value} is not one of the 256 colours. Use 0 to 255.` : `${role}: "${value}" is not a colour like "#FF5C00".`);
    }
  }
}
