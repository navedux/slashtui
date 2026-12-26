// slashtui diff-view 0.1.0 https://slashui.dev/docs/diff-view
import {diffLines, languageOf, plainText, safeText, spansWidth, useLog, useTheme, useWidth, wrapHanging, wrapSpans, type ActiveTheme, type Diff, type DiffGap, type DiffLine, type DiffNote, type DiffOptions, type DiffSource, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Line, Text} from './text.js';
import {changeCount} from './tool-call-tree.js';

export interface DiffViewProps extends Pick<DiffOptions, 'contextLines' | 'highlightWords'> {
  /** "split" is side by side. That needs more than 100 columns. With less, it's one under the other. */
  mode?: 'unified' | 'split';
  /** False shows the whole file. */
  collapseUnchanged?: boolean;
  /** A patch, or the text before and after. */
  patch?: string;
  before?: string;
  after?: string;
  filename?: string;
  maxLines?: number;
}

/** What changed in a file. Log: a normal unified diff. */
export function DiffView({patch, before, after, filename = '', maxLines = Infinity, mode = 'unified', collapseUnchanged = true, contextLines, highlightWords}: DiffViewProps) {
  const {columns: text, full, name} = useWidth();
  const theme = useTheme();
  const isSplit = mode === 'split' && name === 'wide';
  const columns = isSplit ? full : text;
  const diff = diffLines(sourceOf({patch, before, after}), {
    language: languageOf(filename),
    filename,
    contextLines: collapseUnchanged ? contextLines : Number.MAX_SAFE_INTEGER,
    highlightWords,
  });
  if (useLog({to: 'stdout', text: logDiff(diff, filename)})) return null;
  const rows = (isSplit ? splitRows : diffRows)(diff, columns - 4, theme);
  return (
    <Box flexDirection="column" width={columns} paddingX={2}>
      {filename && (
        <Box justifyContent="space-between">
          <Text truncate="middle" maxWidth={columns - 16}>{diff.files > 1 ? `${diff.files} files` : filename}</Text>
          <Line spans={changeCount(diff, theme.icons)} />
        </Box>
      )}
      {diff.problem && <Line spans={[{text: `${theme.icons.error} `, tone: 'danger'}, {text: diff.problem}]} />}
      {rows.slice(0, maxLines).map((spans, i) => <Line key={i} spans={spans} />)}
      {rows.length > maxLines && <Text tone="muted">{`${rows.length - maxLines} more lines`}</Text>}
    </Box>
  );
}

export const editTitle = (files: number, filename: string) => `Edit ${files > 1 ? `${files} files` : safeText(filename)}`;

export const sourceOf = ({patch, before = '', after = ''}: Pick<DiffViewProps, 'patch' | 'before' | 'after'>): DiffSource =>
  patch === undefined ? {before, after} : {patch};

const kinds = {add: {mark: 'added', tone: 'success', band: 'add'}, remove: {mark: 'removed', tone: 'danger', band: 'remove'}} as const;

const digitsOf = (rows: Diff['rows']) => Math.max(3, ...rows.map(row => ('line' in row ? String(row.line).length : 0)));
const gapRow = ({hidden}: DiffGap, digits: number, {icons}: ActiveTheme): Span[] => [
  {text: `${' '.repeat(digits - 1)}${icons.more} ${hidden} unchanged ${hidden === 1 ? 'line' : 'lines'}`, tone: 'muted'},
];

/** The name of a file, or something else the patch does. */
const noteRows = ({text}: DiffNote, width: number): Span[][] => wrapSpans([{text}], width).map(({spans}) => spans);

/** One line in rows of exactly this width: its number, its mark, and the code. */
function lineRows(row: DiffLine, digits: number, width: number, {icons}: ActiveTheme): Span[][] {
  const kind = row.kind === 'same' ? undefined : kinds[row.kind];
  const paint = (span: Span): Span => (kind && !span.band ? {...span, band: kind.band} : span);
  return wrapHanging(row.spans, width - digits - 3).map((spans, i) => {
    const number = i === 0 ? String(row.line).padStart(digits) : ' '.repeat(digits);
    const start: Span[] = [
      {text: `${number} `, tone: kind ? 'muted' : 'subtle'},
      {text: `${kind && i === 0 ? icons[kind.mark] : ' '} `, tone: kind?.tone},
    ];
    return [...start, ...spans, space(width - digits - 3 - spansWidth(spans))].map(paint);
  });
}
const space = (cells: number): Span => ({text: ' '.repeat(Math.max(0, cells))});

/** The change in rows of exactly this width, one under the other. */
export function diffRows({rows}: Pick<Diff, 'rows'>, width: number, theme: ActiveTheme): Span[][] {
  const digits = digitsOf(rows);
  return rows.flatMap(row => {
    if (row.kind === 'note') return noteRows(row, width);
    return row.kind === 'gap' ? [gapRow(row, digits, theme)] : lineRows(row, digits, width, theme);
  });
}

/** The old file on the left, the new one on the right. */
function splitRows({rows}: Diff, width: number, theme: ActiveTheme): Span[][] {
  const digits = digitsOf(rows);
  const half = Math.floor((width - 3) / 2);
  const side = (line?: DiffLine) => (line ? lineRows(line, digits, half, theme) : []);
  const drawn: Span[][] = [];
  let [old, fresh]: [DiffLine[], DiffLine[]] = [[], []];
  /** Lines that went and lines that came in their place stand next to each other. */
  const flush = () => {
    for (let i = 0; i < Math.max(old.length, fresh.length); i++) {
      const [left, right] = [side(old[i]), side(fresh[i])];
      for (let row = 0; row < Math.max(left.length, right.length); row++) {
        drawn.push([...(left[row] ?? [space(half)]), {text: ` ${theme.icons.guide} `, tone: 'subtle'}, ...(right[row] ?? [])]);
      }
    }
    [old, fresh] = [[], []];
  };
  let shift = 0; // how much further a line is in the new file
  for (const row of rows) {
    if (row.kind === 'remove' || row.kind === 'add') {
      (row.kind === 'add' ? fresh : old).push(row);
      shift += row.kind === 'add' ? 1 : -1;
      continue;
    }
    flush();
    if (row.kind === 'gap') drawn.push(gapRow(row, digits, theme));
    else if (row.kind === 'note') {
      drawn.push(...noteRows(row, width));
      shift = 0; // another file
    } else [old, fresh] = [[{...row, line: row.line - shift}], [row]];
    flush();
  }
  flush();
  return drawn;
}

/** Starts with what happened to which file, then the lines, the way `git diff` shows them. */
export function logDiff({rows, added, removed, files, problem}: Diff, filename: string): string {
  const signs = {add: '+', remove: '-', same: ' '};
  const body = rows.map(row => {
    if (row.kind === 'note') return row.text;
    return row.kind === 'gap' ? `@@ ${row.hidden} unchanged lines @@` : signs[row.kind] + plainText(row.spans);
  });
  return [`${editTitle(files, filename)} (+${added} -${removed})`.replace('  ', ' '), ...(problem ? [problem] : []), ...body].join('\n');
}
