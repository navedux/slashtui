// slashtui token-status-bar 0.1.0 https://slashui.dev/docs/token-status-bar
import {formatCost, formatCount, formatDuration, spansWidth, useElapsed, useLog, useTheme, useWidth, type Hint, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {hintSpans} from './key-hints.js';
import {Line} from './text.js';

export interface TokenStatusBarProps {
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  contextUsed?: number;
  contextLimit?: number;
  costUsd?: number;
  branch?: string;
  /** "plan", "auto". */
  mode?: string;
  /** Give it useHints(), and it always shows the keys that work right now. */
  hints?: readonly Hint[];
  status?: 'idle' | 'working' | 'error';
  /** When the work began. Shows as "Working 12s". */
  startedAt?: number;
  printInLogs?: boolean;
}

const barWidth = 8;

/** One row, always: keys on the left, where things stand on the right. What matters least goes first when it's narrow. */
export function TokenStatusBar(props: TokenStatusBarProps) {
  const {model, inputTokens, outputTokens, contextUsed, contextLimit, costUsd, branch, mode, hints = [], status = 'idle', startedAt, printInLogs} = props;
  const {icons, unicode} = useTheme();
  const {columns, name} = useWidth();
  const elapsed = useElapsed(status === 'working' ? startedAt : undefined);

  const share = contextUsed !== undefined && contextLimit ? Math.min(1, contextUsed / contextLimit) : undefined;
  const isFull = share !== undefined && share > 0.8;
  const context: Span[] = share === undefined ? [] : [
    {text: `${isFull ? `${icons.warning} ` : ''}${Math.round(share * 100)}%`, tone: isFull ? 'warning' : 'muted'},
    ...(name === 'compact' ? [] : [{text: ' context', tone: isFull ? 'warning' : 'muted'} as const]),
  ];
  const filled = share === undefined ? 0 : Math.max(share > 0 ? 1 : 0, Math.round(share * barWidth));
  const meter: Span[] = share === undefined ? [] : [
    {text: icons.filled.repeat(filled), tone: isFull ? 'warning' : 'muted'},
    {text: `${icons.empty.repeat(barWidth - filled)} `, tone: 'subtle'},
  ];
  const tokens = [inputTokens, outputTokens].some(count => count !== undefined) && `${formatCount((inputTokens ?? 0) + (outputTokens ?? 0))} tokens`;
  // From left to right, and in which order they go when there's no room.
  const facts = [
    {text: mode, leaves: 4},
    {text: branch, leaves: 2},
    {text: tokens, leaves: 1},
    {text: costUsd !== undefined && formatCost(costUsd), leaves: 3},
    {text: model, leaves: 5},
  ].filter((fact): fact is {text: string; leaves: number} => Boolean(fact.text));
  const right = (keep: number, withMeter: boolean): Span[] =>
    [
      ...facts.filter(({leaves}) => leaves > keep).map(({text}): Span[] => [{text, tone: 'muted'}]),
      ...(context.length > 0 ? [[...(withMeter ? meter : []), ...context]] : []),
    ].flatMap((item, i) => (i > 0 ? [{text: ` ${icons.dot} `, tone: 'subtle'} as const, ...item] : item));

  const work: Span[] = status === 'idle' ? [] : [
    status === 'error'
      ? {text: `${icons.error} Stopped by an error`, tone: 'danger'}
      : {text: startedAt === undefined ? 'Working' : `Working ${formatDuration(elapsed, {whole: true}).padEnd(3)}`, tone: 'muted'}, // the keys next to it stay where they are at 10s
  ];
  const taken = (spans: readonly Span[]) => (spans.length > 0 ? spansWidth(spans) + 3 : 0);
  const width = columns - 4 - taken(work);
  // The keys someone needs right now come before the facts. Four of them are enough.
  const firstKeys = spansWidth(hintSpans(hints, {width, unicode, max: 4}));
  const versions = [right(0, true), ...[0, 1, 2, 3, 4, 5].map(keep => right(keep, false)), []];
  const state = versions.find(spans => firstKeys + taken(spans) <= width) ?? [];
  const keys = hintSpans(hints, {width: width - taken(state), unicode});
  const left = [...work, ...(work.length > 0 && keys.length > 0 ? [{text: '   '}] : []), ...keys];

  useLog(printInLogs ? `[info] ${[...facts.map(({text}) => text), context.map(({text}) => text).join('')].filter(Boolean).join(', ')}` : undefined);
  return (
    <Box width={columns} height={1} paddingX={2} justifyContent="space-between" flexShrink={0}>
      <Line spans={left} />
      {state.length > 0 && <Line spans={state} />}
    </Box>
  );
}
