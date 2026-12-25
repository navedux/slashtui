import type {Keyboard} from '../keys/keyboard.js';

export type Appearance = 'dark' | 'light';

export interface AppearanceOptions {
  /** What the app asked for. */
  setting?: 'auto' | Appearance;
  env: Record<string, string | undefined>;
  ask?: Keyboard['ask'];
}

const whatIsYourBackground = '\x1b]11;?\x1b\\';
const background = /\]11;rgba?:([\da-f]{1,4})\/([\da-f]{1,4})\/([\da-f]{1,4})/i;
const patienceMs = 100;

/** The app's setting, then SLASHTUI_THEME, then the terminal's own answer, then COLORFGBG, then dark. */
export async function findAppearance({setting = 'auto', env, ask}: AppearanceOptions): Promise<Appearance> {
  if (setting !== 'auto') return setting;
  if (env.SLASHTUI_THEME === 'light' || env.SLASHTUI_THEME === 'dark') return env.SLASHTUI_THEME;
  const color = await ask?.(whatIsYourBackground, background, patienceMs);
  if (color) return brightness(color.slice(1)) > 0.5 ? 'light' : 'dark';
  const last = env.COLORFGBG?.split(';').at(-1);
  return last === '7' || last === '15' ? 'light' : 'dark';
}

/** 0 is black, 1 is white. Terminals send one to four hex digits per colour. */
function brightness(hex: readonly string[]): number {
  const [red = 0, green = 0, blue = 0] = hex.map(part => Number.parseInt(part, 16) / (16 ** part.length - 1));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
