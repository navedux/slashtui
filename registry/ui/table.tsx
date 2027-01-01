// slashui table 0.1.0 https://slashui.dev/docs/table
import {oneLine, plainText, sliceSpans, textWidth, truncateText, useLog, useRows, useTheme, useWidth, type Span} from '@slashtui/core';
import {useMemo} from 'react';
import {Box} from './box.js';
import {EmptyState, Skeleton} from './states.js';
import {Line, Text} from './text.js';

/** One column. `key` is the field of a row it shows. */
export type Column<Row> = {
  [Key in keyof Row & string]: {
    key: Key;
    header?: string;
    /** Numbers stand on the right by themselves. */
    align?: 'left' | 'right';
    /** Exactly this wide. */
    width?: number;
    /** When there isn't even this much room, the column goes. */
    minWidth?: number;
    /** 1 stays longest. By default the columns on the right go first. */
    priority?: number;
    /** Text, or pieces with a colour. */
    format?(value: Row[Key], row: Row): string | readonly Span[];
  };
}[keyof Row & string];

export interface TableProps<Row extends object> {
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  /** What stays the same about a row when the data is new, like its id. The pointer stays on it. */
  rowId?(row: Row): string;
  /** Enter. With it the table has a pointer, and shows a part of a long list. Without it, it shows every row. */
  onSelect?(row: Row, index: number): void;
  /** The app keeps the pointer. */
  selectedIndex?: number;
  /** The pointer moved. */
  onChange?(index: number): void;
  /** Rows to show at once, with a pointer. */
  visibleCount?: number;
  loading?: boolean;
  /** When there are no rows. */
  emptyMessage?: string;
  autoFocus?: boolean;
  /** Where a log gets it. */
  logTo?: 'stdout' | 'stderr';
}

interface Laid {
  header: string;
  cells: (readonly Span[])[];
  isRight: boolean;
  natural: number;
  least: number;
  rank: number;
  width: number;
}
const gap = 2;

/** Rows and columns. In a narrow window the least important columns go, and long cells are cut. */
export function Table<Row extends object>({columns, rows, rowId, onSelect, selectedIndex, onChange, visibleCount = 15, loading = false, emptyMessage = 'Nothing here yet', autoFocus, logTo = 'stdout'}: TableProps<Row>) {
  const {icons, unicode, reader} = useTheme();
  const {full} = useWidth();
  const room = full - 4;
  const laid = useMemo(() => columns.map((column, i) => measure(column as Column<object>, rows, i)), [columns, rows]);
  const list = useRows({rows, rowId, at: selectedIndex, onMove: onChange, onPick: onSelect && (index => onSelect(rows[index]!, index)), visibleCount, autoFocus});
  // Someone who listens gets it as lines. When they can choose something in it, they hear it once it has the keys.
  const isChoice = reader && onSelect;
  const isLines = useLog(loading ? undefined : rows.length === 0 ? emptyMessage : isChoice ? undefined : {to: logTo, text: asText(laid)});
  if (loading) return <Skeleton rows={4} />;
  if (isLines && !(isChoice && list.focused)) return null;
  if (rows.length === 0) return <EmptyState title={emptyMessage} />;

  const shown = fit(laid, room);
  const cell = ({cells, width, isRight}: Laid, row: number, isAt: boolean, isFirst: boolean): Span[] => {
    const spans = cells[row]!;
    const text = plainText(spans);
    const short = truncateText(text, width, {ascii: !unicode});
    const cut = short === text ? spans : [...sliceSpans(spans, 0, short.length - icons.cut.length), {text: icons.cut, tone: spans.at(-1)?.tone}];
    const space = {text: ' '.repeat(Math.max(0, width - textWidth(short)))};
    const look = isAt && isFirst && list.focused ? cut.map(span => ({...span, tone: 'accent' as const, bold: true})) : cut;
    return isRight ? [space, ...look] : [...look, space];
  };
  const hidden = laid.length - shown.length;
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Text tone="muted" wrap="truncate">{`  ${shown.map(({header, width, isRight}) => pad(truncateText(header, width, {ascii: !unicode}), width, isRight)).join(' '.repeat(gap)).trimEnd()}`}</Text>
      {list.above > 0 && <Text tone="muted">{`  ${list.above} more`}</Text>}
      {list.rows.map(({index, focused}) => (
        <Line
          key={index}
          painted={focused && list.focused && full}
          spans={[focused ? {text: `${icons.pointer} `, tone: list.focused ? 'accent' : 'muted', bold: list.focused} : {text: '  '}, ...shown.flatMap((column, i) => [...(i > 0 ? [{text: ' '.repeat(gap)}] : []), ...cell(column, index, focused, i === 0)])]}
        />
      ))}
      {list.below > 0 && <Text tone="muted">{`  ${list.below} more`}</Text>}
      {hidden > 0 && <Text tone="muted" truncate="end">{`  ${hidden} more ${hidden === 1 ? 'column' : 'columns'} in a wider window`}</Text>}
    </Box>
  );
}

const pad = (text: string, width: number, isRight: boolean) => (isRight ? ' '.repeat(Math.max(0, width - textWidth(text))) + text : text + ' '.repeat(Math.max(0, width - textWidth(text))));

function measure({key, header: name = key, align, width, minWidth, priority, format}: Column<object>, rows: readonly object[], place: number): Laid {
  const header = oneLine(name);
  const values = rows.map(row => (row as Record<string, unknown>)[key]);
  const cells = values.map((value, i): readonly Span[] => {
    const cell = format ? (format as (value: unknown, row: object) => string | readonly Span[])(value, rows[i]!) : String(value ?? '');
    return typeof cell === 'string' ? [{text: oneLine(cell)}] : cell.map(span => ({...span, text: oneLine(span.text)}));
  });
  const isRight = align ? align === 'right' : typeof values.find(value => value !== undefined && value !== null) === 'number';
  const natural = width ?? cells.reduce((most, spans) => Math.max(most, textWidth(plainText(spans))), textWidth(header));
  // A number that's cut is another number, so it stays whole.
  return {header, cells, isRight, natural, least: width ?? Math.min(natural, minWidth ?? (isRight ? natural : 12)), rank: priority ?? place + 1, width: natural};
}

/** The least important ones go until the rest fits, and then the widest get narrower. */
function fit(columns: readonly Laid[], room: number): Laid[] {
  let kept = [...columns];
  const total = (key: 'least' | 'width') => kept.reduce((sum, column) => sum + column[key] + gap, -gap);
  while (kept.length > 1 && total('least') > room) {
    const last = Math.max(...kept.map(({rank}) => rank));
    kept = kept.toSpliced(kept.findLastIndex(({rank}) => rank === last), 1);
  }
  kept = kept.map(column => ({...column}));
  while (total('width') > room) {
    const widest = kept.filter(({width, least}) => width > Math.min(least, room)).toSorted((a, b) => b.width - a.width)[0];
    if (!widest) break;
    widest.width--;
  }
  return kept;
}

/** Every column and every row, for a log. */
function asText(columns: readonly Laid[]): string {
  const row = (textOf: (column: Laid) => string) => columns.map(column => pad(textOf(column), column.natural, column.isRight)).join('  ').trimEnd();
  return [row(({header}) => header), ...(columns[0]?.cells ?? []).map((_, i) => row(({cells}) => plainText(cells[i]!)))].join('\n');
}
