import {useEffect, useRef} from 'react';
import {useSession, type LogLine} from './session.js';

export interface LogWhen {
  /** What the line is about, or how far it is. A new one is news. */
  about?: string | number;
  /** For numbers that go up and down. Only a new high is news. */
  high?: number;
}

/**
 * What this part says in a log: a line whenever the text changes. Someone with a screen reader gets the same lines.
 * Text with numbers that keep changing needs `when`, or it's a line for each of them.
 * It returns true when lines take the place of drawing. On any other screen it does nothing.
 */
export function useLog(line: string | LogLine | null | undefined, when?: LogWhen): boolean {
  const {logs, reader, write} = useSession();
  const isLines = logs || reader;
  const last = useRef<LogWhen & {text: string}>(undefined);
  useEffect(() => {
    const next: LogLine | null | undefined = typeof line === 'string' ? {to: 'stderr', text: line} : line;
    if (!isLines || !next?.text || next.text === last.current?.text) return;
    const {about, high = 0} = last.current ?? {};
    if (when && last.current && when.about === about && !(when.high !== undefined && when.high > high)) return;
    last.current = {text: next.text, ...when};
    write(next);
  });
  return isLines;
}

/**
 * For a list that only grows: each item once, when it's new. Keep the same objects while it does.
 * Returns true when lines take the place of drawing.
 */
export function useLogLines<Item extends object>(items: readonly Item[], inWords: (item: Item) => string, to: LogLine['to'] = 'stdout'): boolean {
  const {logs, reader, write} = useSession();
  const isLines = logs || reader;
  const written = useRef<{last: Item | undefined; count: number}>({last: undefined, count: 0});
  useEffect(() => {
    if (!isLines) return;
    const {last, count} = written.current;
    const at = last ? items.lastIndexOf(last) : -1;
    // An app that makes new objects every time still has a list that got longer.
    const next = at === -1 ? Math.min(count, items.length) : at + 1;
    for (const item of items.slice(next)) write({to, text: inWords(item)});
    written.current = {last: items.at(-1), count: items.length};
  });
  return isLines;
}
