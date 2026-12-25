import {renderToString, Text} from 'ink';
import type {ColorLevel} from '../terminal/capabilities.js';

const levels: ColorLevel[] = ['none', 'ansi16', 'ansi256', 'truecolor'];
const lowest = (a: ColorLevel, b: ColorLevel) => levels[Math.min(levels.indexOf(a), levels.indexOf(b))]!;

/** Ink turns colours into codes with a library that looks at the terminal itself. We can't change what it found, so we never ask for more. */
function inkLevel(): ColorLevel {
  const sample = renderToString(<Text color="#010203">x</Text>);
  if (sample.includes('38;2;')) return 'truecolor';
  if (sample.includes('38;5;')) return 'ansi256';
  return sample.includes('\x1b[') ? 'ansi16' : 'none';
}

export const drawableLevel = (wanted: ColorLevel): ColorLevel => (wanted === 'none' ? 'none' : lowest(wanted, inkLevel()));
