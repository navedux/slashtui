import {spawn} from 'node:child_process';
import {useEffect, useRef, type ReactNode} from 'react';
import {useSession} from '../app/session.js';
import {useKeys} from '../keys/hooks.js';

/** Tells core what Ctrl+O shows. One history per app: Ink prints only the first and says nothing about a second. */
export function useFullView(full: () => ReactNode): void {
  const {claimFull, showFull} = useSession();
  const latest = useRef(full);
  useEffect(() => {
    latest.current = full;
  });
  useEffect(() => claimFull(() => latest.current()), [claimFull]);
  useKeys([{keys: ['ctrl+o'], command: 'full', description: 'full history'}], showFull);
}

const commandNotFound = 127;

/** Show text in the person's own pager. Resolves when they close it. */
export function runPager(text: string, env: Record<string, string | undefined>): Promise<void> {
  return new Promise((resolve, reject) => {
    // exec, so that stopping it stops the pager itself and not only the shell around it.
    const pager = spawn(`exec ${env.PAGER || 'less -R'}`, {shell: true, stdio: ['pipe', 'inherit', 'inherit']});
    const stop = () => pager.kill();
    const ignore = () => {}; // ctrl+c reaches us too, but in a pager it only means "stop searching"
    process.on('SIGINT', ignore);
    process.once('exit', stop);
    pager.stdin.on('error', () => {}); // they closed it before reading everything
    pager.on('error', reject);
    pager.on('close', code => {
      process.off('SIGINT', ignore);
      process.off('exit', stop);
      if (code === commandNotFound) reject(new Error(`Couldn't open ${env.PAGER || 'less'}.`));
      else resolve();
    });
    pager.stdin.end(text);
  });
}
