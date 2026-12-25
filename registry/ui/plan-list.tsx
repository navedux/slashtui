// slashtui plan-list 0.1.0 https://slashui.dev/docs/plan-list
import {safeText, useCapabilities, useLog, useTheme, useWidth, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Line, Text} from './text.js';

export interface PlanStep {
  id: string;
  label: string;
  status: 'todo' | 'active' | 'done' | 'skipped';
  note?: string;
}

export interface PlanListProps {
  title?: string;
  items: PlanStep[];
  maxVisible?: number;
}

const marks = {todo: 'waiting', active: 'current', done: 'success', skipped: 'stopped'} as const;
const tones = {todo: 'muted', active: 'default', done: 'success', skipped: 'muted'} as const;

/** The agent's list of steps. Log: a line as each step ends. */
export function PlanList({title, items, maxVisible = 6}: PlanListProps) {
  const {icons} = useTheme();
  const {columns} = useWidth();
  const {rows} = useCapabilities();
  const steps = items.map(item => <StepLog key={item.id} step={item} />);
  if (useLog(undefined)) return steps;
  if (rows < 10 || items.length === 0) return null;
  const row = ({label, status, note}: PlanStep): Span[] => [
    {text: `${icons[marks[status]]} `, tone: tones[status]},
    {text: safeText(label), bold: status === 'active', tone: status === 'active' ? 'default' : 'muted'},
    ...(note || status === 'skipped' ? [{text: `  ${safeText(note ?? 'skipped')}`, tone: 'muted'} as const] : []),
  ];
  if (rows < 16) {
    // A low window has one row for it: where the work is, and how far.
    const at = currentOf(items);
    return <Line spans={[...row(items[at]!), {text: `  ${at + 1} of ${items.length}`, tone: 'muted'}]} />;
  }
  const {before, shown, after} = fold(items, Math.max(3, Math.min(maxVisible, Math.floor(rows / 4))));
  return (
    <Box flexDirection="column" flexShrink={0} width={columns} paddingRight={2}>
      {title && <Text truncate="end" maxWidth={columns - 4}>{`  ${safeText(title)}`}</Text>}
      {before > 0 && <Line spans={[{text: `${icons.success} `, tone: 'success'}, {text: `${before} done`, tone: 'muted'}]} />}
      {shown.map(item => <Line key={item.id} spans={row(item)} />)}
      {after > 0 && <Text tone="muted">{`  ${after} more`}</Text>}
    </Box>
  );
}

/** The step it's at. The last one, when all of them are done. */
function currentOf(items: PlanStep[]): number {
  const at = items.findIndex(({status}) => status === 'active' || status === 'todo');
  return at === -1 ? items.length - 1 : at;
}

/** The current step always shows. Finished ones fold away first. */
function fold(items: PlanStep[], max: number): {before: number; shown: PlanStep[]; after: number} {
  if (items.length <= max) return {before: 0, shown: items, after: 0};
  const at = currentOf(items);
  const from = Math.min(at > 1 ? at : 0, items.length - max + 1);
  const room = max - (from > 0 ? 1 : 0);
  const to = from + room < items.length ? from + room - 1 : items.length;
  return {before: from, shown: items.slice(from, to), after: items.length - to};
}

function StepLog({step: {label, status, note}}: {step: PlanStep}) {
  useLog(status === 'done' || status === 'skipped' ? `[ok] ${safeText(label)}${status === 'skipped' ? ` (${note ?? 'skipped'})` : ''}` : undefined);
  return null;
}
