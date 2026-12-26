// slashtui states 0.1.0 https://slashui.dev/docs/states
import {safeText, useLog, useTheme, useWidth, wrapText} from '@slashtui/core';
import {Box} from './box.js';
import {Text} from './text.js';

export interface SkeletonProps {
  rows?: number;
}

/** Lines where text will be. It's as high as what comes, so nothing moves when it's there. */
export function Skeleton({rows = 3}: SkeletonProps) {
  const {icons} = useTheme();
  const {columns} = useWidth();
  if (useLog({to: 'reader', text: 'Loading'})) return null;
  const lengths = [0.5, 0.35, 0.6, 0.45];
  return (
    <Box flexDirection="column" paddingLeft={2}>
      {Array.from({length: rows}, (_, i) => <Text key={i} tone="subtle">{icons.line.repeat(Math.max(4, Math.floor((columns - 4) * lengths[i % lengths.length]!)))}</Text>)}
    </Box>
  );
}

export interface EmptyStateProps {
  /** Why there's nothing: "No services yet". */
  title: string;
  /** What to do about it: "Start one with atlas new". */
  hint?: string;
}

/** Nothing here, and what to do about it. */
export function EmptyState({title, hint = ''}: EmptyStateProps) {
  const {columns} = useWidth();
  if (useLog([title, hint].filter(Boolean).join('. '))) return null;
  return (
    <Box flexDirection="column" paddingLeft={2}>
      {wrapText(safeText(title), columns - 4).map(({text}, i) => <Text key={i}>{text}</Text>)}
      {hint && wrapText(safeText(hint), columns - 4).map(({text}, i) => <Text key={i} tone="muted">{text}</Text>)}
    </Box>
  );
}

export interface ErrorStateProps {
  /** What didn't work: "Couldn't load the services". */
  title: string;
  /** Why, and what to do: "No network. Try again with r". */
  detail?: string;
}

/** Something didn't work, why, and what to do about it. */
export function ErrorState({title, detail = ''}: ErrorStateProps) {
  const {icons} = useTheme();
  const {columns} = useWidth();
  if (useLog(`[error] ${[title, detail].filter(Boolean).join(': ')}`)) return null;
  return (
    <Box flexDirection="column">
      {wrapText(safeText(title), columns - 4).map(({text}, i) => (
        <Text key={i}>
          <Text tone="danger">{i === 0 ? `${icons.error} ` : '  '}</Text>
          {text}
        </Text>
      ))}
      {detail && wrapText(safeText(detail), columns - 4).map(({text}, i) => <Text key={i} tone="muted">{`  ${text}`}</Text>)}
    </Box>
  );
}
