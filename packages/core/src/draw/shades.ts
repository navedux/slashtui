import type {Span} from '../text/spans.js';
import type {ActiveTheme} from '../theme/active.js';
import {amount} from './columns.js';

const tones = ['track', 'accentLow', 'accentMid', 'accent'] as const;
const signs = ['·', '░', '▒', '█'];
const plain = ['.', '-', '+', '#'];

/** One cell that says how much, from 0 to 1. In colour a square gets brighter, without colour it fills up. */
export function shade({edge, unicode}: Pick<ActiveTheme, 'edge' | 'unicode'>, share: number): Span {
  const level = amount(share) === 0 ? 0 : share <= 0.34 ? 1 : share <= 0.67 ? 2 : 3;
  return {text: !unicode ? plain[level]! : edge('accent') ? '■' : signs[level]!, tone: tones[level]};
}
