// slashtui log-view 0.1.0 https://slashui.dev/docs/log-view
import {safeText, truncateText, useLogLines, useScroll, useTheme, useWidth, type Tone} from '@slashtui/core';
import {Box} from './box.js';
import {Text} from './text.js';

export interface LogViewLine {
  text: string;
  level?: 'debug' | 'info' | 'warn' | 'error';
  /** Already written out, like "12:04:31". */
  time?: string;
}

export interface LogViewProps {
  /** Keep the same objects while the list grows, so a log writes each one once. */
  lines: readonly LogViewLine[];
  /** Rows for the lines. It's always this high, so nothing below it moves. */
  height?: number;
  /** Stay at the end while lines arrive. Looking back stops that, and `f` starts it again. */
  follow?: boolean;
  /** Only the lines this says yes to. */
  filter?(line: LogViewLine): boolean;
  autoFocus?: boolean;
  /** Where a log gets it. */
  logTo?: 'stdout' | 'stderr';
}

const tones: Record<NonNullable<LogViewLine['level']>, Tone> = {debug: 'muted', info: 'info', warn: 'warning', error: 'danger'};

/** A window onto a long log. */
export function LogView({lines, height = 10, follow = false, filter = () => true, autoFocus, logTo = 'stdout'}: LogViewProps) {
  const {unicode} = useTheme();
  const {full} = useWidth();
  const shown = lines.filter(filter);
  const view = useScroll({length: shown.length, height, follow, autoFocus});
  if (useLogLines(shown, ({time, level, text}) => [time, level, text].filter(Boolean).join(' '), logTo)) return null;
  const hasLevel = lines.some(({level}) => level);
  const timeWidth = Math.max(0, ...shown.slice(view.from, view.to).map(({time = ''}) => time.length));
  const room = full - 4 - (timeWidth ? timeWidth + 2 : 0) - (hasLevel ? 7 : 0);
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Box flexDirection="column" height={Math.min(height, Math.max(1, lines.length))}>
        {shown.length === 0 && <Text tone="muted">  No lines yet</Text>}
        {shown.slice(view.from, view.to).map(({time = '', level, text}, i) => (
          <Text key={view.from + i} wrap="truncate">
            {timeWidth > 0 && <Text tone="muted">{`  ${time.padEnd(timeWidth)}`}</Text>}
            {hasLevel && <Text tone={level && tones[level]}>{`  ${(level ?? '').padEnd(5)}`}</Text>}
            <Text tone={level === 'debug' ? 'muted' : 'default'}>{`  ${truncateText(safeText(text).replaceAll('\n', ' '), room, {ascii: !unicode})}`}</Text>
          </Text>
        ))}
      </Box>
      {shown.length > height && (
        <Text tone="muted">{`  ${view.following ? `Following, ${shown.length} lines` : `${view.from + 1} to ${view.to} of ${shown.length}`}`}</Text>
      )}
    </Box>
  );
}
