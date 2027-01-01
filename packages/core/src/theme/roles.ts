/** What a colour is for. Parts ask for a role, never for a colour. */
export const roles = [
  'text',
  'muted',
  'subtle',
  'accent',
  'success',
  'warning',
  'danger',
  'info',
  'heading',
  'code',
  'link',
  'user',
  'keyword',
  'string',
  'function',
  'comment',
  'addBand',
  'removeBand',
  'addWord',
  'removeWord',
  'onBand',
  'selectionBand',
  'track',
  'accentLow',
  'accentMid',
  'accentBand',
  'onAccent',
] as const;
export type Role = (typeof roles)[number];

const styles = ['plain', 'bold', 'dim', 'underline', 'inverse', 'bold inverse'] as const;
/** Used where there is no colour, or where a theme doesn't want one. */
export type Style = (typeof styles)[number];
export const isStyle = (value: unknown): value is Style => styles.includes(value as Style);

type Base = 'black' | 'red' | 'green' | 'yellow' | 'blue' | 'magenta' | 'cyan' | 'white';
/** The 16 colours every terminal has. The person's own settings decide how they look. */
export type Ansi16Name = Base | `${Base}Bright`;

type FullColor = `#${string}` | number | Style | null;
/**
 * One line in a theme file. null means the terminal's own colour.
 * A number is one of the 256 colours. The first 16 are the person's own, also where there are more colours.
 */
export type ColorRow = readonly [full: FullColor, ansi256: number | Style | null, ansi16: Ansi16Name | Style | null, none: Style];

/** What a piece of text can ask for. */
export type Tone = 'default' | Exclude<Role, 'text' | 'onAccent' | `${string}Band` | `${string}Word`>;
/** What can be painted behind it. */
export type Band = 'add' | 'remove' | 'addWord' | 'removeWord' | 'selection' | 'accent';

export const bandRoles: Record<Band, Role> = {
  add: 'addBand',
  remove: 'removeBand',
  addWord: 'addWord',
  removeWord: 'removeWord',
  selection: 'selectionBand',
  accent: 'accentBand',
};

/** `bar` is one line down the left side, and nothing else. */
export type Border = 'rounded' | 'single' | 'double' | 'bold' | 'bar' | 'none';
export type Density = 'comfortable' | 'compact';

export type IconName =
  | 'success'
  | 'error'
  | 'warning'
  | 'info'
  | 'waiting'
  | 'current'
  | 'stopped'
  | 'pointer'
  | 'bullet'
  | 'more'
  | 'cut'
  | 'end'
  | 'added'
  | 'removed'
  | 'guide'
  | 'branch'
  | 'lastBranch'
  | 'line'
  | 'filled'
  | 'empty'
  | 'full'
  | 'hatch'
  | 'checked'
  | 'unchecked'
  | 'open'
  | 'closed'
  | 'mask'
  | 'dot';

export type SpinnerName = 'square' | 'dots' | 'bars' | 'corner' | 'pulse';
