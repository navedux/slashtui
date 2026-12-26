// slashtui agent-health-demo 0.1.0 https://slashui.dev/docs/agent-health
import {noise} from '@slashtui/core';
import {AgentHealth, type AgentHealthProps, type AgentStats} from '../ui/agent-health.js';

/** Your own runs come from your logs. These are made up, and always the same. */
const runs = (seed: number, bad: number): AgentStats['runs'] =>
  Array.from({length: 160}, (_, i) => {
    const luck = noise(i * 7, seed);
    return luck < bad * 0.4 ? 'failed' : luck < bad ? 'slow' : 'ok';
  });

const agents: AgentStats[] = [
  {name: 'Support', note: '1.2s', runs: runs(1, 0.03)},
  {name: 'Research', note: '3.4s', runs: runs(2, 0.08)},
  {name: 'Billing', note: '0.9s', runs: runs(3, 0.18)},
  {name: 'Coding', note: '5.2s', runs: runs(4, 0.1)},
];

export function AgentHealthDemo({title = '4 agents'}: Partial<AgentHealthProps>) {
  return <AgentHealth title={title} agents={agents} />;
}
