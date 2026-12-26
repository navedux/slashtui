// slashtui token-status-bar 0.1.0 https://slashui.dev/docs/token-status-bar
import {formatCost, formatCount, formatDuration, spansWidth, useCapabilities, useElapsed, useLog, useTheme, useWidth, type Hint, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {hintSpans, KeyHints} from './key-hints.js';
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
  /** "idle" when nobody says it. */
  status?: 'idle' | 'working' | 'error';
  /** When the work began. Shows as "Working 12s". */
  startedAt?: number;
  printInLogs?: boolean;
}

const barWidth = 8;
/** The meter needs this many columns. */
const meterFrom = 88;
/** Room for four keys. It stays free, or the facts would come and go while the keys change. */
const keysRoom = 46;

/** One row, always: keys on the left, where things stand on the right. What matters least goes first when it's narrow. */
export function TokenStatusBar(props: TokenStatusBarProps) {
  const {model, inputTokens, outputTokens, contextUsed, contextLimit, costUsd, branch, mode, status = 'idle', startedAt, printInLogs} = props;
  const hints = props.hints ?? [];
  const {icons, unicode} = useTheme();
  const {columns, name} = useWidth();
  const {rows} = useCapabilities();
  const elapsed = useElapsed(status === 'working' ? startedAt : undefined);

  const used = contextLimit ? contextUsed! / contextLimit : NaN; // a provider can leave out either
  const share = Number.isNaN(used) ? undefined : Math.max(0, Math.min(1, used));
  const isFull = share !== undefined && share > 0.8;
  // When it's narrow, it only shows once it matters.
  const context: Span[] = share === undefined || (name === 'compact' && !isFull) ? [] : [
    {text: `${isFull ? `${icons.warning} ` : ''}${Math.round(share * 100)}% context`, tone: isFull ? 'warning' : 'muted'},
  ];
  const filled = share === undefined ? 0 : Math.max(share > 0 ? 1 : 0, Math.round(share * barWidth));
  const meter: Span[] = share === undefined || columns < meterFrom ? [] : [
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
  const right = (keep: number): Span[] =>
    [
      ...facts.filter(({leaves}) => leaves > keep).map(({text}): Span[] => [{text, tone: 'muted'}]),
      ...(context.length > 0 ? [[...meter, ...context]] : []),
    ].flatMap((item, i) => (i > 0 ? [{text: ` ${icons.dot} `, tone: 'subtle'} as const, ...item] : item));

  const work: Span[] = status === 'idle' ? [] : [
    status === 'error'
      ? {text: `${icons.error} Stopped by an error`, tone: 'danger'}
      : {text: startedAt === undefined ? 'Working' : `Working ${formatDuration(elapsed, {whole: true}).padEnd(3)}`, tone: 'muted'}, // the keys next to it stay where they are at 10s
  ];
  const taken = (spans: readonly Span[]) => (spans.length > 0 ? spansWidth(spans) + 3 : 0);
  const width = columns - 4 - taken(work);
  // First the keys that work here, then the facts, then the keys that work everywhere.
  const ownKeys = spansWidth(hintSpans(hints.filter(({everywhere}) => !everywhere), {width, unicode, max: 4}));
  const factsRoom = isFull || !props.hints ? Infinity : columns - 4 - keysRoom;
  const state = [0, 1, 2, 3, 4, 5].map(right).find(spans => taken(spans) <= factsRoom && ownKeys + taken(spans) <= width) ?? [];
  const keys = hintSpans(hints, {width: width - taken(state), unicode});
  const left = [...work, ...(work.length > 0 && keys.length > 0 ? [{text: '   '}] : []), ...keys];

  const isLines = useLog(printInLogs ? `[info] ${[...facts.map(({text}) => text), context.map(({text}) => text).join('')].filter(Boolean).join(', ')}` : undefined);
  if (isLines) return <KeyHints hints={hints} />; // nobody wants to hear numbers change
  if (rows < 10) return null; // the prompt needs what is left
  return (
    <Box width={columns} height={1} paddingX={2} justifyContent="space-between" flexShrink={0}>
      <Line spans={left} />
      {state.length > 0 && <Line spans={state} />}
    </Box>
  );
}
