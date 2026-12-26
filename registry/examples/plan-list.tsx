// slashtui plan-list-demo 0.1.0 https://slashui.dev/docs/plan-list
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {PlanList} from '../ui/plan-list.js';

const steps = ['Read the test and the code', 'Find out why it fails', 'Stop after one retry', 'Run the test twenty times'];

export function PlanListDemo() {
  const exit = useExit();
  // Your agent says when a step is done. Here a timer does.
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (at === steps.length) return exit();
    const timer = setTimeout(() => setAt(at + 1), 1000);
    return () => clearTimeout(timer);
  }, [at, exit]);

  return <PlanList title="Fix the payment test" items={steps.map((label, i) => ({id: String(i), label, status: i < at ? 'done' : i === at ? 'active' : 'todo'}))} />;
}
