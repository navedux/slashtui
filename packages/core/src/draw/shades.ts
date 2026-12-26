import type {Span} from '../text/spans.js';
import type {ActiveTheme} from '../theme/active.js';
import type {Tone} from '../theme/roles.js';
import {amount} from './columns.js';

const tones: readonly Tone[] = ['track', 'accentLow', 'accentMid'];
const signs = ['·', '░', '▒', '█'];
const plain = ['.', '-', '+', '#'];

/** One cell that says how much, from 0 to 1. In colour a square gets brighter, without colour it fills up. */
export function shade({edge, draw, unicode}: Pick<ActiveTheme, 'edge' | 'draw' | 'unicode'>, share: number): Span {
  const level = amount(share) === 0 ? 0 : share <= 0.34 ? 1 : share <= 0.67 ? 2 : 3;
  return {text: !unicode ? plain[level]! : edge('accent') ? '■' : signs[level]!, tone: tones[level] ?? draw};
}
