// slashtui agent-run 0.1.0 https://slashui.dev/docs/agent-run
import {amount, formatDuration, joinSpans, oneLine, padText, textWidth, useElapsed, useLog, useTheme, useWidth, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {ChartTitle} from './chart-title.js';
import {Line} from './text.js';

export interface RunStep {
  label: string;
  /** When it began: `Date.now()`. */
  startedAt: number;
  /** Without it, it's still running. */
  endedAt?: number;
  failed?: boolean;
}

export interface AgentRunProps {
  title?: string;
  steps: readonly RunStep[];
}

const second = 1000;
const minute = 60 * second;
const sizes = [100, 200, 500, second, 2 * second, 3 * second, 5 * second, 10 * second, 15 * second, 30 * second, minute, 2 * minute, 5 * minute, 10 * minute, 30 * minute, 60 * minute];

/** Every step on one clock, so slow ones stand out. Log: a line as each step ends. */
export function AgentRun({title, steps}: AgentRunProps) {
  const {icons, gap, unicode} = useTheme();
  const width = useWidth().columns - 4;
  const isRunning = steps.some(({endedAt}) => endedAt === undefined);
  const start = steps.length > 0 ? Math.min(...steps.map(({startedAt}) => startedAt)) : 0;
  const elapsed = useElapsed(isRunning ? start : undefined);
  if (useLog(undefined)) return steps.map((step, i) => <StepLog key={i} step={step} />);
  if (steps.length === 0) return null;

  const since = (time = start) => amount(time - start);
  const now = Math.max(elapsed, ...steps.map(({startedAt, endedAt}) => since(endedAt ?? startedAt)));
  const tick = sizes.find(size => now / size <= 4) ?? now / 4;
  const ticks = Math.max(1, Math.ceil(now / tick));
  const names = Math.min(Math.floor(width / 3), Math.max(...steps.map(({label}) => textWidth(oneLine(label))))) + 2;
  const room = Math.max(4, width - names - 8);
  const place = (time: number) => Math.round((time / (ticks * tick)) * room);
  const lines = Array.from({length: ticks}, (_, i) => place(i * tick));
  const empty = (): Span[] => Array.from({length: room}, (_, x) => (lines.includes(x) ? {text: icons.guide, tone: 'track'} : {text: ' '}));
  const bars = steps.map(step => ({...step, from: since(step.startedAt), took: amount(since(step.endedAt ?? start + now) - since(step.startedAt))}));
  const longest = Math.max(...bars.filter(({endedAt}) => endedAt !== undefined).map(({took}) => took));
  const row = ({label, from, took, endedAt, failed}: (typeof bars)[number]): Span[] => {
    const isLive = endedAt === undefined;
    const cells = empty();
    const at = Math.min(room - 1, place(from));
    const last = Math.min(room, Math.max(at + 1, place(from + took)));
    for (let x = at; x < last; x++) cells[x] = isLive ? {text: icons.hatch, band: 'accent'} : {text: icons.full, tone: failed ? 'danger' : took === longest ? 'default' : 'subtle'};
    return [{text: `${padText(oneLine(label), names - 2, {ascii: !unicode})}  `}, ...cells, {text: formatDuration(took, {whole: isLive}).padStart(8), tone: 'muted'}];
  };
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <ChartTitle title={title} right={formatDuration(now, {whole: isRunning})} />
      {bars.map((bar, i) => (
        <Box key={i} flexDirection="column">
          <Line spans={joinSpans(row(bar))} />
          {gap > 0 && <Line spans={joinSpans([{text: ' '.repeat(names)}, ...empty()])} />}
        </Box>
      ))}
      <Line spans={[{text: axis(lines, tick, names), tone: 'muted'}]} />
    </Box>
  );
}

/** The time under each line, where there's room for it. */
function axis(lines: readonly number[], tick: number, indent: number): string {
  return lines.reduce((words, at, i) => {
    const label = i === 0 ? '0s' : formatDuration(i * tick, {whole: tick >= second});
    return words.length > 0 && indent + at < words.length + 1 ? words : words.padEnd(indent + at) + label;
  }, '');
}

function StepLog({step: {label, startedAt, endedAt, failed}}: {step: RunStep}) {
  useLog(endedAt === undefined ? undefined : `[${failed ? 'error' : 'ok'}] ${oneLine(label)} ${formatDuration(amount(endedAt - startedAt))}`);
  return null;
}
