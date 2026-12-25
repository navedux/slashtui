import {useEffect, useRef} from 'react';
import {useSession, type LogLine} from './session.js';

/**
 * What this part says in a log: a line whenever the text changes. Someone with a screen reader gets the same lines.
 * It returns true when lines take the place of drawing. On any other screen it does nothing.
 */
export function useLog(line: string | LogLine | null | undefined): boolean {
  const {logs, reader, write} = useSession();
  const isLines = logs || reader;
  const last = useRef<string>(undefined);
  useEffect(() => {
    const next: LogLine | null | undefined = typeof line === 'string' ? {to: 'stderr', text: line} : line;
    if (!isLines || !next?.text || next.text === last.current) return;
    last.current = next.text;
    write(next);
  });
  return isLines;
}
