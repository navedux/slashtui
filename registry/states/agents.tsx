import {AgentHealth} from '../ui/agent-health.js';
import {AgentRun} from '../ui/agent-run.js';
import {ContextMeter} from '../ui/context-meter.js';
import {hard, type States} from './kit.js';

const start = 1_700_000_000_000;
const steps = [
  {label: 'Read', startedAt: start, endedAt: start + 1600},
  {label: 'Search', startedAt: start + 1200, endedAt: start + 3300},
  {label: 'Edit', startedAt: start + 3300, endedAt: start + 5700},
  {label: 'Test', startedAt: start + 5700, endedAt: start + 9800, failed: true},
  {label: 'Review', startedAt: start + 9800, endedAt: start + 11_000},
];
const runs = Array.from({length: 200}, (_, i) => (i % 29 === 0 ? 'failed' as const : i % 13 === 0 ? 'slow' as const : 'ok' as const));

export const states: States = {
  'a run that ended': {part: 'agent-run', app: <AgentRun title="Fix the payment test" steps={steps} />, keeps: ['Fix the payment test', 'Search', '4.1s', '0s'], spoken: ['[ok] Search 2.1s', '[error] Test 4.1s']},
  'one very short step': {part: 'agent-run', app: <AgentRun steps={[{label: 'Read', startedAt: start, endedAt: start}]} />, keeps: ['Read', '0ms'], spoken: ['[ok] Read 0ms']},
  'no steps yet': {part: 'agent-run', app: <><AgentRun title="Fix it" steps={[]} /><AgentHealth title="Agents" agents={[]} /></>, keeps: ['Agents'], spoken: ['Agents: no runs yet']},
  'a name nobody can fit': {part: 'agent-run', foreign: true, app: <AgentRun title={hard.repeat(4)} steps={[{label: hard.repeat(3), startedAt: start, endedAt: start + 90_000}]} />, keeps: ['1m 30s']},
  'four agents': {part: 'agent-health', app: <AgentHealth agents={[{name: 'Support', note: '1.2s', runs}, {name: 'Research', runs: runs.slice(1, 20)}, {name: 'Nobody', runs: []}]} />, keeps: ['3 agents', 'Support', '96.5%', 'no runs yet'], spoken: ['Support: 96.5% of 200 runs worked, 1.2s', 'Nobody: no runs yet']},
  'a context a third full': {part: 'context-meter', app: <ContextMeter limit={200_000} parts={[{label: 'System', tokens: 12_000}, {label: 'Files', tokens: 38_000}, {label: 'Chat', tokens: 26_000}, {label: 'Memory', tokens: 1}]} />, keeps: ['76k', 'of 200k tokens', '38%', 'System', 'Memory']},
  'a context that is over': {part: 'context-meter', app: <ContextMeter limit={1000} parts={[{label: 'Files', tokens: 9000}]} />, keeps: ['9k', '100%']},
  'a context nobody knows': {part: 'context-meter', app: <ContextMeter limit={Number.NaN} parts={[{label: 'Files', tokens: Number.NaN}]} />, keeps: ['0%']},
};
