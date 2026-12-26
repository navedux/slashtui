// slashtui agent-run-demo 0.1.0 https://slashui.dev/docs/agent-run
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {AgentRun, type AgentRunProps, type RunStep} from '../ui/agent-run.js';

const plan = [['Read', 1600], ['Search', 2100], ['Edit', 2400], ['Test', 4100], ['Review', 2000]] as const;

export function AgentRunDemo({title = 'Fix the payment test'}: Partial<AgentRunProps>) {
  const exit = useExit();
  const [steps, setSteps] = useState<RunStep[]>(() => [{label: plan[0][0], startedAt: Date.now()}]);
  // Your agent says when a step begins and ends. Here a timer does.
  useEffect(() => {
    if (steps.at(-1)?.endedAt) return exit();
    const next = plan[steps.length];
    const timer = setTimeout(() => {
      const now = Date.now();
      const ended = steps.map(step => ({...step, endedAt: step.endedAt ?? now}));
      setSteps(next ? [...ended, {label: next[0], startedAt: now}] : ended);
    }, plan[steps.length - 1]![1]);
    return () => clearTimeout(timer);
  }, [exit, steps]);

  return <AgentRun title={title} steps={steps} />;
}
