// slashui context-meter 0.1.0 https://slashui.dev/docs/context-meter
import {amount, formatCount, joinSpans, useLog, useTheme, useWidth, type Span, type Tone} from '@slashtui/core';
import {Box} from './box.js';
import {ChartTitle} from './chart-title.js';
import {Line} from './text.js';

export interface ContextPart {
  /** "Files", "Chat". */
  label: string;
  tokens: number;
  tone?: Tone;
}

export interface ContextMeterProps {
  parts: readonly ContextPart[];
  /** Tokens the model can hold. */
  limit: number;
  /** Rows of dots. */
  height?: number;
}

const tones: Tone[] = ['subtle', 'accent', 'info', 'success', 'keyword'];
// Without colour each part has a sign of its own.
const signs = ['●', '◆', '■', '▲', '◇'];
const plain = ['#', '*', '+', '%', '='];

/** What fills the context window, one dot at a time. Log: how full it is and with what, at every quarter. */
export function ContextMeter({parts, limit, height = 5}: ContextMeterProps) {
  const {edge, draw, unicode, gap} = useTheme();
  const width = useWidth().columns - 4;
  const used = parts.reduce((sum, {tokens}) => sum + amount(tokens), 0);
  const share = amount(limit) > 0 ? Math.min(1, used / limit) : 0;
  const percent = `${Math.round(share * 100)}%`;
  if (useLog(`[info] Context: ${formatCount(used)} of ${formatCount(limit)} tokens, ${percent}. ${parts.map(({label, tokens}) => `${label} ${formatCount(amount(tokens))}`).join(', ')}`, {about: Math.floor(share * 4)})) return null;

  const sign = (i: number) => (!unicode ? plain[i % plain.length]! : edge('accent') ? '●' : signs[i % signs.length]!);
  const toneOf = ({tone}: ContextPart, i: number) => tone ?? (i % tones.length === 1 ? draw : tones[i % tones.length]!);
  const total = width * height;
  let end = 0;
  const ends = parts.map(({tokens}) => {
    const before = Math.round(amount(limit) > 0 ? (end / limit) * total : 0);
    end += amount(tokens);
    // Something small is never nothing.
    return Math.min(total, Math.max(amount(tokens) > 0 ? before + 1 : before, Math.round(amount(limit) > 0 ? (end / limit) * total : 0)));
  });
  const dot = (x: number, y: number): Span => {
    const at = ends.findIndex(last => x * height + y < last);
    return at === -1 ? {text: unicode ? '·' : '.', tone: 'subtle'} : {text: sign(at), tone: toneOf(parts[at]!, at)};
  };
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <ChartTitle title={formatCount(used)} note={`of ${formatCount(limit)} tokens`} right={percent} />
      {Array.from({length: height}, (_, y) => <Line key={y} spans={joinSpans(Array.from({length: width}, (__, x) => dot(x, y)))} />)}
      <Box marginTop={gap} columnGap={2} flexWrap="wrap">
        {parts.map((part, i) => <Line key={i} spans={[{text: `${sign(i)} `, tone: toneOf(part, i)}, {text: part.label, tone: 'muted'}]} />)}
      </Box>
    </Box>
  );
}
