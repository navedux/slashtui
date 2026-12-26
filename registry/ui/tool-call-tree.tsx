// slashtui tool-call-tree 0.1.0 https://slashui.dev/docs/tool-call-tree
import {formatDuration, oneLine, safeText, spansWidth, textWidth, truncateText, useElapsed, useLog, useTheme, useWidth, wrapText, type ActiveTheme, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Spinner} from './spinner.js';
import {Line, Text} from './text.js';

export interface ToolCall {
  id: string;
  /** "Read", "Run", "Edit". */
  name: string;
  /** What it works on: "src/index.ts". */
  summary?: string;
  status: 'pending' | 'running' | 'success' | 'error' | 'cancelled';
  /** While it runs, the time counts from here. */
  startedAt?: number;
  durationMs?: number;
  changes?: {added: number; removed: number};
  /** A word on the right: "approved". */
  result?: string;
  output?: string;
  children?: ToolCall[];
}

export interface OutputOptions {
  /** What a call printed, under it. "errors" when nobody says it: only for one that failed, and the last line while it runs. */
  showOutput?: 'none' | 'errors' | 'all';
  /** Its first lines, 8 when nobody says it. */
  maxOutputLines?: number;
}

export interface ToolCallTreeProps extends OutputOptions {
  calls: ToolCall[];
}

/** What the agent does, one row for each call. Log: a line for each call when it ends. */
export function ToolCallTree({calls, ...options}: ToolCallTreeProps) {
  const {columns} = useWidth();
  if (useLog(undefined)) return calls.map(call => <CallLog key={call.id} call={call} />);
  const running = firstRunning(calls);
  return (
    <Box flexDirection="column">
      {calls.map(call => <CallRows key={call.id} call={call} width={columns} column={wordColumn(calls)} running={running} {...options} />)}
    </Box>
  );
}

function CallLog({call}: {call: ToolCall}) {
  useLog(hasEnded(call) ? logCall(call) : undefined);
  return null;
}

export const hasEnded = ({status}: ToolCall) => status !== 'pending' && status !== 'running';
/** Where the words start: after the longest name, also of the calls inside. */
export const wordColumn = (calls: readonly ToolCall[], guide = 0): number =>
  Math.max(0, ...calls.map(({name, children = []}) => Math.max(guide + textWidth(safeText(name)) + 4, wordColumn(children, guide ? guide + 2 : 4))));
/** The one that gets the spinner. Only one thing moves. */
export function firstRunning(calls: readonly ToolCall[]): string | undefined {
  return calls.find(({status}) => status === 'running')?.id;
}

export interface CallRowsProps extends OutputOptions {
  call: ToolCall;
  width: number;
  /** The cell where the words start, the same for a whole group. */
  column: number;
  running?: string;
  /** Guide lines in front of a call inside a call. */
  guide?: string;
  /** The full conversation: cut nothing. */
  full?: boolean;
}

/** One call: its row, what it printed, and the calls inside it. */
export function CallRows({call, guide = '', ...at}: CallRowsProps) {
  const {icons} = useTheme();
  const {width, column, running, showOutput = 'errors', maxOutputLines = 8, full = false} = at;
  const {children = []} = call;
  const inner = guide.replace(icons.branch, icons.guide).replace(icons.lastBranch, ' ');
  return (
    <>
      <CallRow call={call} width={width} column={column} moves={call.id === running} guide={guide} />
      {outputRows(call, {width, column, showOutput, max: full ? Infinity : maxOutputLines, full}, inner).map((text, i) => (
        <Text key={i} tone="muted" truncate="end" maxWidth={width - 2}>{text}</Text>
      ))}
      {children.map((child, i) => (
        <CallRows
          {...at}
          key={child.id}
          call={child}
          guide={`${inner || '  '}${i === children.length - 1 ? icons.lastBranch : icons.branch} `}
        />
      ))}
    </>
  );
}

const marks = {pending: 'waiting', running: 'current', success: 'success', error: 'error', cancelled: 'stopped'} as const;
const tones = {pending: 'muted', running: 'default', success: 'success', error: 'danger', cancelled: 'muted'} as const;

function CallRow({call, width, column, moves, guide}: {call: ToolCall; width: number; column: number; moves: boolean; guide: string}) {
  const theme = useTheme();
  const elapsed = useElapsed(moves ? call.startedAt : undefined);
  // A quick call never shows a time that is gone before anyone can read it.
  const time = elapsed > 0 ? formatDuration(elapsed, {whole: true}) : call.durationMs !== undefined && formatDuration(call.durationMs);
  const right = rightSide(call, time, theme);
  const name = safeText(call.name);
  const gap = ' '.repeat(Math.max(1, column - textWidth(guide) - 2 - textWidth(name)));
  const room = width - 2 - column - (right.length > 0 ? spansWidth(right) + 2 : 0);
  return (
    <Box width={width} paddingRight={2} justifyContent="space-between">
      <Text wrap="truncate">
        <Text tone="subtle">{guide}</Text>
        {moves ? <Spinner /> : <Text tone={tones[call.status]}>{theme.icons[marks[call.status]]}</Text>}
        <Text tone="muted">{` ${name}${gap}`}</Text>
        {truncateText(oneLine(call.summary ?? ''), Math.max(1, room), {position: 'middle', ascii: !theme.unicode})}
      </Text>
      {right.length > 0 && <Line spans={right} />}
    </Box>
  );
}


function rightSide({changes, result, status}: ToolCall, time: string | false, {icons}: ActiveTheme): Span[] {
  const words = [result, status === 'cancelled' && !result && 'stopped', time].filter(Boolean).join('  ');
  return [
    ...(changes ? changeCount(changes, icons) : []),
    ...(changes && words ? [{text: '  '}] : []),
    ...(words ? [{text: words, tone: 'muted'} as const] : []),
  ];
}

export const changeCount = ({added, removed}: {added: number; removed: number}, icons: ActiveTheme['icons']): Span[] => [
  {text: `${icons.added}${added}`, tone: 'success'},
  {text: ' '},
  {text: `${icons.removed}${removed}`, tone: 'danger'},
];

interface OutputAt {
  width: number;
  column: number;
  showOutput: 'none' | 'errors' | 'all';
  max: number;
  full: boolean;
}

/** Running: the latest line. Ended: the first ones, and how many more there are. */
function outputRows({status, output, children}: ToolCall, {width, column, showOutput, max, full}: OutputAt, guide: string): string[] {
  const isShown = full || showOutput === 'all' || status === 'running' || (showOutput === 'errors' && status === 'error');
  if (!output?.trim() || !isShown || (showOutput === 'none' && !full)) return [];
  // Under the words, unless there's little room or calls hang below it.
  const lead = guide || (children?.length ? '  ' : '');
  const indent = lead + ' '.repeat(width < 60 ? 4 : Math.max(2, column - textWidth(lead)));
  const lines = safeText(output).trim().split('\n');
  const room = width - 2 - textWidth(indent);
  if (status === 'running' && !full) return [indent + lines.at(-1)!];
  // What went wrong is never cut, because it says how to fix it.
  const rows = lines.slice(0, max).map(line => (full || status === 'error' ? wrapText(line, room).map(({text}) => text) : [line]));
  while (rows.flat().length > max && rows.length > 1) rows.pop();
  const shown = rows.flat();
  const more = lines.length - rows.length + (shown.length > max ? 1 : 0);
  return [...shown.slice(0, max).map(row => indent + row), ...(more > 0 ? [`${indent}${more} more ${more === 1 ? 'line' : 'lines'}, ctrl+o`] : [])];
}

const words = {pending: 'waiting', running: 'info', success: 'ok', error: 'error', cancelled: 'warn'} as const;

/** `[ok] Read src/index.ts (12ms)`. The calls inside it come first. */
export function logCall(call: ToolCall): string {
  const {name, summary, status, durationMs, changes, result, output, children = []} = call;
  const facts = [
    changes && `+${changes.added} -${changes.removed}`,
    result ?? (status === 'cancelled' ? 'stopped' : undefined),
    durationMs !== undefined && formatDuration(durationMs),
  ].filter(Boolean);
  const reason = status === 'error' && output?.trim() ? `: ${safeText(output).trim().split('\n')[0]}` : '';
  const line = `[${words[status]}] ${[oneLine(name), oneLine(summary ?? ''), facts.length > 0 && `(${facts.join(', ')})`].filter(Boolean).join(' ')}${reason}`;
  return [...children.map(logCall), line].join('\n');
}
