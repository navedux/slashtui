// slashtui diff-view 0.1.0 https://slashui.dev/docs/diff-view
import {diffLines, languageOf, plainText, safeText, spansWidth, useLog, useTheme, useWidth, wrapHanging, type ActiveTheme, type Diff, type DiffLine, type DiffOptions, type DiffSource, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Line, Text} from './text.js';
import {changeCount} from './tool-call-tree.js';

export interface DiffViewProps extends Pick<DiffOptions, 'contextLines' | 'highlightWords'> {
  /** A patch, or the text before and after. */
  patch?: string;
  before?: string;
  after?: string;
  filename?: string;
  maxLines?: number;
}

/** What changed in a file. Log: a normal unified diff. */
export function DiffView({patch, before, after, filename = '', maxLines = Infinity, ...options}: DiffViewProps) {
  const {columns} = useWidth();
  const theme = useTheme();
  const diff = diffLines(sourceOf({patch, before, after}), {language: languageOf(filename), ...options});
  const rows = diffRows(diff, columns - 4, theme);
  useLog(logDiff(diff, filename), 'stdout');
  return (
    <Box flexDirection="column" width={columns} paddingX={2}>
      {filename && (
        <Box justifyContent="space-between">
          <Text truncate="middle" maxWidth={columns - 16}>{filename}</Text>
          <Line spans={changeCount(diff, theme.icons)} />
        </Box>
      )}
      {rows.slice(0, maxLines).map((spans, i) => <Line key={i} spans={spans} />)}
      {rows.length > maxLines && <Text tone="muted">{`${rows.length - maxLines} more lines`}</Text>}
    </Box>
  );
}

export const sourceOf = ({patch, before = '', after = ''}: Pick<DiffViewProps, 'patch' | 'before' | 'after'>): DiffSource =>
  patch === undefined ? {before, after} : {patch};

const kinds = {add: {mark: 'added', tone: 'success', band: 'add'}, remove: {mark: 'removed', tone: 'danger', band: 'remove'}} as const;

/** The change in rows of exactly this width, with line numbers, marks and colours. */
export function diffRows({rows}: Pick<Diff, 'rows'>, width: number, {icons}: ActiveTheme): Span[][] {
  const lines = rows.filter((row): row is DiffLine => row.kind !== 'gap');
  const digits = Math.max(3, ...lines.map(({line}) => String(line).length));
  return rows.flatMap((row): Span[][] => {
    if (row.kind === 'gap') {
      return [[{text: `${' '.repeat(digits - 1)}${icons.more} ${row.hidden} unchanged ${row.hidden === 1 ? 'line' : 'lines'}`, tone: 'muted'}]];
    }
    const kind = row.kind === 'same' ? undefined : kinds[row.kind];
    const paint = (span: Span): Span => (kind && !span.band ? {...span, band: kind.band} : span);
    return wrapHanging(row.spans, width - digits - 3).map((spans, i) => {
      const number = i === 0 ? String(row.line).padStart(digits) : ' '.repeat(digits);
      const start: Span[] = [
        {text: `${number} `, tone: kind ? 'muted' : 'subtle'},
        {text: `${kind && i === 0 ? icons[kind.mark] : ' '} `, tone: kind?.tone},
      ];
      const used = digits + 3 + spansWidth(spans);
      return [...start, ...spans, {text: ' '.repeat(Math.max(0, width - used))}].map(paint);
    });
  });
}

/** Starts with what happened to which file, then the lines, the way `git diff` shows them. */
export function logDiff({rows, added, removed}: Diff, filename: string): string {
  const signs = {add: '+', remove: '-', same: ' '};
  const body = rows.map(row => (row.kind === 'gap' ? `@@ ${row.hidden} unchanged lines @@` : signs[row.kind] + plainText(row.spans)));
  return [`Edit ${safeText(filename)} (+${added} -${removed})`.replace('  ', ' '), ...body].join('\n');
}
