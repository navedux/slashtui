// slashtui tool-call-tree-demo 0.1.0 https://slashui.dev/docs/tool-call-tree
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {ToolCallTree, type ToolCall} from '../ui/tool-call-tree.js';

const work = [
  {name: 'Read', summary: 'src/pay/charge.ts', ms: 300},
  {name: 'Edit', summary: 'src/pay/charge.ts', ms: 700, changes: {added: 2, removed: 2}},
  {name: 'Run', summary: 'pnpm test charge --repeat 20', ms: 2400, result: '20 of 20 passed'},
];

export function ToolCallTreeDemo() {
  const exit = useExit();
  // Your agent says when a call ends. Here a timer does.
  const [at, setAt] = useState(0);
  useEffect(() => {
    const now = work[at];
    if (!now) return exit();
    const timer = setTimeout(() => setAt(at + 1), now.ms);
    return () => clearTimeout(timer);
  }, [at, exit]);

  const calls = work.map(({name, summary, ms, changes, result}, i): ToolCall => {
    const call = {id: String(i), name, summary};
    if (i > at) return {...call, status: 'pending'};
    return i === at ? {...call, status: 'running'} : {...call, status: 'success', durationMs: ms, changes, result};
  });
  return <ToolCallTree calls={calls} />;
}
