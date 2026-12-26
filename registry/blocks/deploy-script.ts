// slashtui deploy 0.1.0 https://slashui.dev/docs/deploy
// A pretend deploy, so the screen has something to show. Put your own work here:
// keep what useRun() returns, and nothing in deploy.tsx has to change.
import {useEffect, useState} from 'react';
import type {ToolCall} from '../ui/tool-call-tree.js';

export const places = {
  staging: {name: 'Staging', address: 'https://staging.atlas.example.com', running: '4.2.0'},
  production: {name: 'Production', address: 'https://atlas.example.com', running: '4.2.0'},
};
export type Place = keyof typeof places;

export const checks = [
  {value: 'types', label: 'Types'},
  {value: 'lint', label: 'Lint'},
  {value: 'tests', label: 'Unit tests', hint: '214 of them'},
  {value: 'browser', label: 'Browser tests', hint: 'One of them fails today'},
] as const;
export type Check = (typeof checks)[number]['value'];

interface Step {
  name: string;
  summary: string;
  ms: number;
  /** In place of the summary while it runs, from 0 to 1. */
  during?(share: number): string;
  /** It fails, with this as the reason. */
  error?: string;
}

const checkSteps: Record<Check, Step> = {
  types: {name: 'Check', summary: 'types', ms: 1200},
  lint: {name: 'Check', summary: 'lint', ms: 600},
  tests: {name: 'Run', summary: '214 unit tests', ms: 2400, during: share => `${Math.round(share * 214)} of 214 unit tests`},
  browser: {name: 'Run', summary: 'browser tests', ms: 2100, error: 'checkout.spec.ts: the pay button never came\nWaited 5 seconds for the button "Pay" on /checkout'},
};

export interface Run {
  steps: ToolCall[];
  status: 'running' | 'live' | 'failed';
  tookMs: number;
}

/** Does the work, one step after the other, and stops at the first one that fails. Below 1, `pace` makes it faster. */
export function useRun({place, checks: wanted, pace}: {place: Place; checks: readonly Check[]; pace: number}): Run {
  const [plan] = useState((): Step[] => [
    ...checks.filter(({value}) => wanted.includes(value)).map(({value}) => checkSteps[value]),
    {name: 'Build', summary: 'atlas-web', ms: 1600},
    {name: 'Upload', summary: '36 files', ms: 1500, during: share => `${Math.round(share * 36)} of 36 files`},
    {name: 'Switch', summary: `${place} to 4.2.1`, ms: 500},
  ]);
  const [run, setRun] = useState((): Run => ({
    steps: plan.map(({name, summary}, i) => ({id: String(i), name, summary, status: 'pending'})),
    status: 'running',
    tookMs: 0,
  }));

  useEffect(() => {
    let isOver = false;
    const change = (at: number, next: Partial<ToolCall>) =>
      setRun(now => ({...now, steps: now.steps.map((step, i) => (i === at ? {...step, ...next} : step))}));
    const wait = (ms: number) =>
      new Promise(done => {
        setTimeout(done, ms * pace);
      });
    const work = async () => {
      for (const [at, {summary, ms, during, error}] of plan.entries()) {
        const parts = during ? 12 : 1;
        for (let part = 0; part < parts; part++) {
          change(at, {status: 'running', startedAt: Date.now() - (part * ms) / parts, ...(during && {summary: during(part / parts)})});
          await wait(ms / parts);
          if (isOver) return;
        }
        change(at, {status: error ? 'error' : 'success', summary, durationMs: ms, output: error});
        if (error) return setRun(now => ({...now, status: 'failed'}));
      }
      setRun(now => ({...now, status: 'live', tookMs: plan.reduce((sum, {ms}) => sum + ms, 0)}));
    };
    void work();
    return () => {
      isOver = true;
    };
  }, [pace, plan]);
  return run;
}
