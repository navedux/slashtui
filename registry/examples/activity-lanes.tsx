// slashtui activity-lanes-demo 0.1.0 https://slashui.dev/docs/activity-lanes
import {noise, useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {ActivityLanes, type ActivityLanesProps} from '../ui/activity-lanes.js';

const count = 160;
/** Your own numbers come from your agents. These are made up. */
const numbers = (from: number, seed: number, size: number) => Array.from({length: count}, (_, i) => Math.round(70 * Math.max(0, noise((from + i) / size, seed) * 1.5 - 0.35)));

export function ActivityLanesDemo({height = 5}: Partial<ActivityLanesProps>) {
  const exit = useExit();
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (at === 40) return exit();
    const timer = setTimeout(() => setAt(at + 1), 250);
    return () => clearTimeout(timer);
  }, [at, exit]);

  return (
    <ActivityLanes
      title="67"
      note="runs an hour"
      height={height}
      line={numbers(at, 1, 9)}
      lanes={[
        {label: 'Prompts', values: numbers(at, 2, 3)},
        {label: 'Tools', values: numbers(at, 3, 2)},
        {label: 'Edits', values: numbers(at, 4, 4)},
        {label: 'Models', values: numbers(at, 5, 2)},
      ]}
      labels={['19:30', '19:45', '20:00', '20:15']}
    />
  );
}
