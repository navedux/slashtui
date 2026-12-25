import {isStyle, roles, type Border, type ColorRow, type Density, type IconName, type Role} from './roles.js';
import {slash} from './slash.js';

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
  border: Border;
  /** Text and frames stop here in a wide window. */
  maxWidth: number;
  density: Record<Density, Room>;
  icons: Record<IconName, readonly [unicode: string, ascii: string]>;
  spinner: {frames: readonly string[]; ascii: readonly string[]};
}

/** Only what differs from the slash theme. */
export interface ThemeInput {
  name: string;
  dark?: Partial<Record<Role, ColorRow>>;
  light?: Partial<Record<Role, ColorRow>>;
  border?: Border;
  maxWidth?: number;
  density?: Partial<Record<Density, Room>>;
  icons?: Partial<Record<IconName, readonly [unicode: string, ascii: string]>>;
  spinner?: {frames: readonly string[]; ascii: readonly string[]};
}

/** Make your own theme. Whatever you leave out comes from slash, so one changed colour is one line. */
export function defineTheme(input: ThemeInput): Theme {
  check(input.dark);
  check(input.light);
  return {
    name: input.name,
    dark: {...slash.dark, ...input.dark},
    light: {...slash.light, ...input.light},
    border: input.border ?? slash.border,
    maxWidth: input.maxWidth ?? slash.maxWidth,
    density: {...slash.density, ...input.density},
    icons: {...slash.icons, ...input.icons},
    spinner: input.spinner ?? slash.spinner,
  };
}

/** A wrong value would only show up as missing colour, somewhere, in someone else's terminal. */
function check(colors: Partial<Record<Role, ColorRow>> = {}): void {
  for (const [role, row] of Object.entries(colors)) {
    if (!roles.includes(role as Role)) throw new Error(`"${role}" is not a role. Roles are: ${roles.join(', ')}.`);
    for (const value of row.slice(0, 2)) {
      if (typeof value === 'number' ? Number.isInteger(value) && value >= 0 && value <= 255 : value === null || isStyle(value) || /^#[\da-f]{6}$/i.test(value)) continue;
      throw new Error(typeof value === 'number' ? `${role}: ${value} is not one of the 256 colours. Use 0 to 255.` : `${role}: "${value}" is not a colour like "#FF5C00".`);
    }
  }
}
