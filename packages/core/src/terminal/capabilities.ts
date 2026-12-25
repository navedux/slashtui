export type ColorLevel = 'truecolor' | 'ansi256' | 'ansi16' | 'none';

export interface TerminalCapabilities {
  /** False means log mode: nothing is redrawn and no key ever arrives. */
  interactive: boolean;
  colorLevel: ColorLevel;
  unicode: boolean;
  columns: number;
  rows: number;
  hyperlinks: boolean;
  /** Our best guess, or "unknown". */
  terminal: string;
}

/** Everything the answer depends on, so tests can describe any terminal. */
export interface Surroundings {
  env: Record<string, string | undefined>;
  argv: readonly string[];
  platform: string;
  stdout: {isTTY?: boolean; columns?: number; rows?: number; getColorDepth?(env?: object): number};
  /** Keys can be read: stdin is a terminal, or /dev/tty opens. */
  hasKeyboard: boolean;
}

const forcedLevels: Record<string, ColorLevel> = {
  '0': 'none',
  false: 'none',
  '1': 'ansi16',
  true: 'ansi16',
  '': 'ansi16',
  '2': 'ansi256',
  '3': 'truecolor',
};

const showsLinks = ['iTerm.app', 'WezTerm', 'vscode', 'ghostty', 'kitty', 'windows-terminal'];

export function detectCapabilities(around: Surroundings): TerminalCapabilities {
  const {env, platform, stdout, hasKeyboard} = around;
  const isTerminal = stdout.isTTY === true;
  const terminal = nameOf(env);
  const inCi = env.CI !== undefined && !['', '0', 'false'].includes(env.CI);
  return {
    interactive: isTerminal && !inCi && hasKeyboard,
    colorLevel: colorLevel(around),
    unicode: env.SLASHTUI_ASCII !== '1' && env.TERM !== 'dumb' && (platform !== 'win32' || terminal !== 'unknown'),
    // Some terminal sessions report 0 by 0 when nobody has told them their size.
    columns: stdout.columns || 80,
    rows: stdout.rows || 24,
    hyperlinks: isTerminal && !env.TMUX && showsLinks.includes(terminal),
    terminal,
  };
}

/** The first rule that says something wins. */
function colorLevel({env, argv, stdout}: Surroundings): ColorLevel {
  if (env.NO_COLOR || argv.includes('--no-color')) return 'none';
  const forced = env.FORCE_COLOR === undefined ? undefined : forcedLevels[env.FORCE_COLOR];
  if (forced) return forced;
  if (env.TERM === 'dumb' || !stdout.isTTY) return 'none';
  const depth = stdout.getColorDepth?.(env) ?? 1;
  if (depth >= 24) return 'truecolor';
  if (depth >= 8) return 'ansi256';
  return depth >= 4 ? 'ansi16' : 'none';
}

function nameOf(env: Surroundings['env']): string {
  if (env.TERM_PROGRAM) return env.TERM_PROGRAM;
  if (env.WT_SESSION) return 'windows-terminal';
  return env.KITTY_WINDOW_ID ? 'kitty' : 'unknown';
}
