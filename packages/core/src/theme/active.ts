import type {BoxProps, TextProps} from 'ink';
import type {Appearance} from '../terminal/appearance.js';
import type {ColorLevel} from '../terminal/capabilities.js';
import type {Theme} from './define.js';
import {bandRoles, isStyle, type Band, type Border, type Density, type IconName, type Role, type Style, type Tone} from './roles.js';

/** What the theme is drawn on. */
export interface Surface {
  appearance: Appearance;
  colorLevel: ColorLevel;
  unicode: boolean;
  density: Density;
  /** A screen reader reads every character of a frame out loud, so there are none. */
  reader?: boolean;
}

export type TextStyle = Pick<TextProps, 'color' | 'backgroundColor' | 'bold' | 'dimColor' | 'underline' | 'inverse'>;
export type FrameStyle = Pick<BoxProps, 'borderStyle' | 'borderColor' | 'borderDimColor' | 'borderTop' | 'borderRight' | 'borderBottom'>;

/** The theme for this terminal: right colours, right characters. */
export interface ActiveTheme extends Surface {
  name: string;
  /** One mark each, for example `icons.success`. */
  icons: Record<IconName, string>;
  spinner: readonly string[];
  border: Border;
  maxWidth: number;
  pad: 0 | 1;
  gap: 0 | 1;
  /** Props for Ink's Text. */
  style(tone: Tone, band?: Band): TextStyle;
  /** The colour of a band as text, for the side of a button under it. Nothing where a band can't be painted. */
  edge(band: Band): TextStyle | undefined;
  /** For drawings: the accent, or the normal text colour where a theme turns the accent inside out. */
  draw: Tone;
  /** Props for Ink's Box. */
  frame(tone: Tone, border?: Border): FrameStyle;
}

const inkBorders = {rounded: 'round', single: 'single', double: 'double', bold: 'bold'} as const;
const columnOf: Record<ColorLevel, 0 | 1 | 2 | 3> = {truecolor: 0, ansi256: 1, ansi16: 2, none: 3};
const looks: Record<Style, TextStyle> = {
  plain: {},
  bold: {bold: true},
  dim: {dimColor: true},
  underline: {underline: true},
  inverse: {inverse: true},
  'bold inverse': {bold: true, inverse: true},
};

/** Marks for someone who listens: no lines, and words where a sign says nothing. */
const spokenIcons = {guide: ' ', branch: ' ', lastBranch: ' ', open: 'open', closed: 'closed', error: 'error:'};

export function activate(theme: Theme, surface: Surface): ActiveTheme {
  const {appearance, colorLevel, unicode, density, reader} = surface;
  const colors = theme[appearance];

  /** A colour, or a style where there is none. */
  const look = (role: Role): {color?: string; style: TextStyle} => {
    const value = colors[role][columnOf[colorLevel]];
    if (value === null) return {style: {}};
    if (typeof value === 'number') return {color: `ansi256(${value})`, style: {}};
    if (isStyle(value)) return {style: looks[value]};
    return {color: value, style: {}};
  };

  const style = (tone: Tone, band?: Band): TextStyle => {
    const text = look(tone === 'default' ? 'text' : tone);
    const own = {...(text.color && {color: text.color}), ...text.style};
    if (!band) return own;
    const behind = look(bandRoles[band]);
    if (!behind.color) return {...own, ...behind.style};
    // We don't know what is behind a band, so it brings its own text colour.
    const onBand = look(band === 'accent' ? 'onAccent' : 'onBand').color;
    return {backgroundColor: behind.color, ...(onBand && {color: onBand}), ...own};
  };

  const edge = (band: Band): TextStyle | undefined => {
    const {color} = look(bandRoles[band]);
    return color && unicode ? {color} : undefined;
  };

  const frame = (tone: Tone, border: Border = theme.border): FrameStyle => {
    if (reader || border === 'none') return {};
    const {color, dimColor, bold} = style(tone);
    const paint = {...(color && {borderColor: color}), ...(dimColor && {borderDimColor: true})};
    if (border === 'bar') {
      const left = unicode ? '┃' : '|';
      const none = {topLeft: '', top: '', topRight: '', right: '', bottomRight: '', bottom: '', bottomLeft: ''};
      return {borderStyle: {...none, left}, borderTop: false, borderRight: false, borderBottom: false, ...paint};
    }
    if (!unicode) return {borderStyle: 'classic', ...paint};
    // Without colour the heavier line is what says "your turn".
    return {borderStyle: bold ? 'bold' : inkBorders[border], ...paint};
  };

  const icons = {
    ...Object.fromEntries(Object.entries(theme.icons).map(([name, [mark, ascii]]) => [name, unicode ? mark : ascii])),
    ...(reader && spokenIcons),
  } as Record<IconName, string>;

  return {
    ...surface,
    ...theme.density[density],
    name: theme.name,
    border: reader ? 'none' : theme.border,
    maxWidth: theme.maxWidth,
    icons,
    spinner: unicode ? theme.spinner.frames : theme.spinner.ascii,
    style,
    draw: look('accent').style.inverse ? 'default' : 'accent',
    edge,
    frame,
  };
}
