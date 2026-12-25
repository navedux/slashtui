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
] as const;
export type Role = (typeof roles)[number];

/** Used where there is no colour. */
export type Style = 'plain' | 'bold' | 'dim' | 'underline' | 'inverse';

type Base = 'black' | 'red' | 'green' | 'yellow' | 'blue' | 'magenta' | 'cyan' | 'white';
/** The 16 colours every terminal has. The person's own settings decide how they look. */
export type Ansi16Name = Base | `${Base}Bright`;

/** One line in a theme file. null means the terminal's own colour. */
export type ColorRow = readonly [full: string | null, ansi256: number | null, ansi16: Ansi16Name | Style | null, none: Style];

/** What a piece of text can ask for. */
export type Tone = 'default' | Exclude<Role, 'text' | `${string}Band` | `${string}Word`>;
/** What can be painted behind it. */
export type Band = 'add' | 'remove' | 'addWord' | 'removeWord' | 'selection';

export const bandRoles: Record<Band, Role> = {
  add: 'addBand',
  remove: 'removeBand',
  addWord: 'addWord',
  removeWord: 'removeWord',
  selection: 'selectionBand',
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
  | 'checked'
  | 'unchecked'
  | 'open'
  | 'closed'
  | 'mask'
  | 'dot';
