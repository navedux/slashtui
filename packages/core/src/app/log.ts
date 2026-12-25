import {useEffect, useRef} from 'react';
import {useSession} from './session.js';

/** Log mode: write a line whenever this text changes. On screen it does nothing. */
export function useLog(text: string | undefined, to: 'stdout' | 'stderr' = 'stderr'): void {
  const {logs, write} = useSession();
  const last = useRef<string>(undefined);
  useEffect(() => {
    if (!logs || !text || text === last.current) return;
    last.current = text;
    write(text, to);
  }, [logs, text, to, write]);
}
