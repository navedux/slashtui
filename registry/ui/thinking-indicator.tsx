// slashtui thinking-indicator 0.1.0 https://slashui.dev/docs/thinking-indicator
import {formatCount, formatDuration, useCapabilities, useElapsed, useFrame, useLog, useTheme} from '@slashtui/core';
import {Box} from './box.js';
import {Spinner} from './spinner.js';
import {Line, Text} from './text.js';

export interface ThinkingIndicatorProps {
  label?: string;
  startedAt?: number;
  tokens?: number;
  /** What someone can do about it: "esc to stop". */
  hint?: string;
  variant?: 'spinner' | 'shimmer';
}

/** Before the first word arrives. `⠋ Thinking… 4.2s · esc to stop`. Log: the label, once. */
export function ThinkingIndicator({label = 'Thinking', startedAt, tokens, hint, variant = 'spinner'}: ThinkingIndicatorProps) {
  const {icons} = useTheme();
  const elapsed = useElapsed(startedAt);
  if (useLog(`[info] ${label}`)) return null;
  const facts = [
    startedAt !== undefined && formatDuration(elapsed, {whole: true}),
    tokens !== undefined && `${formatCount(tokens)} tokens`,
    hint,
  ].filter(Boolean);
  return (
    <Box flexShrink={0}>
      <Box width={2} flexShrink={0}>{variant === 'spinner' && <Spinner />}</Box>
      {variant === 'shimmer' ? <Shimmer text={label + icons.cut} /> : <Text>{label + icons.cut}</Text>}
      <Text tone="muted" wrap="truncate">{facts.length > 0 && ` ${facts.join(` ${icons.dot} `)}`}</Text>
    </Box>
  );
}

const band = 4;

/** A bright band moves over quiet text. */
function Shimmer({text}: {text: string}) {
  const {still} = useCapabilities();
  const frame = useFrame();
  const at = (frame % (text.length + 3 * band)) - band;
  if (still) return <Text tone="muted">{text}</Text>;
  const [from, to] = [Math.max(0, at), Math.max(0, at + band)];
  return <Line spans={[{text: text.slice(0, from), tone: 'muted'}, {text: text.slice(from, to), bold: true}, {text: text.slice(to), tone: 'muted'}]} />;
}
