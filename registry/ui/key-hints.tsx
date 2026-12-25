// slashtui key-hints 0.1.0 https://slashui.dev/docs/key-hints
import {spansWidth, useTheme, useWidth, type Hint, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Line} from './text.js';

export interface KeyHintsProps {
  /** What useHints() gives you, or your own list. */
  hints: readonly Hint[];
  separator?: string;
  /** Never more than this many. */
  max?: number;
}

/** What works right now: `↵ confirm   esc back`. */
export function KeyHints({hints, separator, max}: KeyHintsProps) {
  const {columns} = useWidth();
  const {unicode} = useTheme();
  const spans = hintSpans(hints, {width: columns - 4, unicode, separator, max});
  return <Box paddingX={2} flexShrink={0}>{spans.length > 0 && <Line spans={spans} />}</Box>;
}

const signs: Record<string, string> = {up: '↑', down: '↓', left: '←', right: '→', enter: '↵'};

/** As many hints as fit, in order. The rest is behind `?`, when that key does something. */
export function hintSpans(
  hints: readonly Hint[],
  {width, unicode, separator = '   ', max = Infinity}: {width: number; unicode: boolean; separator?: string; max?: number},
): Span[] {
  const draw = ({keys, label}: Hint): Span[] => {
    const names = [keys].flat();
    const key = unicode ? names.map(name => signs[name] ?? name).join('') : names.join('/');
    return [{text: key}, {text: ` ${label}`, tone: 'muted'}];
  };
  const join = (list: readonly Hint[]) => list.flatMap((hint, i) => [...(i > 0 ? [{text: separator}] : []), ...draw(hint)]);
  const more = hints.filter(({keys}) => [keys].flat()[0] === '?').map(({keys}) => ({keys, label: 'more'}));
  for (let count = Math.min(hints.length, max); count > 0; count--) {
    const shown = count === hints.length ? join(hints) : join([...hints.slice(0, count).filter(({keys}) => [keys].flat()[0] !== '?'), ...more]);
    if (spansWidth(shown) <= width) return shown;
  }
  return [];
}
