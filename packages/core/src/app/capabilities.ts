import type {TerminalCapabilities} from '../terminal/capabilities.js';
import type {Appearance} from '../terminal/appearance.js';
import {useScreen} from './screen.js';
import {useSession} from './session.js';
import {useWindowRows} from './width.js';

export interface Capabilities extends TerminalCapabilities {
  appearance: Appearance;
  /** Nothing should move: the person asked for it, or this is a log. */
  still: boolean;
}

/** What this terminal can do. Parts rarely need it, because the theme and the width already follow it. */
export function useCapabilities(): Capabilities {
  const {capabilities, appearance, still} = useSession();
  const {columns} = useScreen();
  const rows = useWindowRows();
  return {...capabilities, appearance, still, columns, rows};
}
