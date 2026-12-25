import {useEffect, useRef, type ReactNode} from 'react';
import {runProgram} from '../app/program.js';
import {useSession} from '../app/session.js';
import {useKeys} from '../keys/hooks.js';

/** Tells core what Ctrl+O shows. One history per app: Ink prints only the first and says nothing about a second. */
export function useFullView(full: () => ReactNode, active: boolean): void {
  const {claimFull, showFull} = useSession();
  const latest = useRef(full);
  useEffect(() => {
    latest.current = full;
  });
  useEffect(() => claimFull(() => latest.current()), [claimFull]);
  useKeys([{keys: ['ctrl+o'], command: 'full', description: 'full history'}], showFull, {active});
}

/** Show text in the person's own pager. Resolves when they close it. */
export const runPager = (text: string, env: Record<string, string | undefined>): Promise<void> => runProgram(env.PAGER || 'less -R', {input: text});
