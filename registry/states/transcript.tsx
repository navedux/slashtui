import {PlanList, type PlanStep} from '../ui/plan-list.js';
import {ThinkingIndicator} from '../ui/thinking-indicator.js';
import type {ToolCall} from '../ui/tool-call-tree.js';
import {Transcript, type TranscriptEntry} from '../ui/transcript.js';
import type {States} from './kit.js';

const read: ToolCall[] = [
  {id: '1', name: 'Read', summary: 'test/charge.test.ts', status: 'success', durationMs: 12},
  {id: '2', name: 'Read', summary: 'src/pay/charge.ts', status: 'success', durationMs: 9},
  {id: '3', name: 'Run', summary: 'pnpm test charge --repeat 20', status: 'error', durationMs: 6100, output: '4 of 20 failed. Timed out after 5000 ms.'},
];
export const conversation: TranscriptEntry[] = [
  {id: 'a', kind: 'user', text: 'The payment test fails about one time in five. Find out why.'},
  {id: 'b', kind: 'assistant', status: 'done', text: "I'll read the test first, then the code it calls."},
  {id: 'c', kind: 'tools', calls: read},
  {id: 'd', kind: 'assistant', status: 'done', text: "Found it. When the network is slow, `charge()` calls itself again and never counts the tries, so one slow reply can loop until the test times out. I'd stop after one retry:"},
];
export const plan: PlanStep[] = [
  {id: '1', label: 'Read the test and the code', status: 'done'},
  {id: '2', label: 'Find out why it fails', status: 'done'},
  {id: '3', label: 'Stop after one retry', status: 'active'},
  {id: '4', label: 'Run the test twenty times', status: 'todo'},
];
const answer = `## What went wrong

When the network is slow, \`charge()\` calls itself again and **never counts the tries**. See [the test](https://example.com/test).

- one slow reply can loop
- the test gives up after 5 seconds
  - which is too late

\`\`\`ts
export async function charge(cart, tries = 1) {
  // Stop after one retry.
  if (!res.ok && tries > 0) return charge(cart, tries - 1);
}
\`\`\`

| Try | Time | Result |
|---|---:|---|
| 1 | 5.0s | timed out |
| 2 | 0.2s | ok |
`;

export const states: States = {
  conversation: {app: <Transcript entries={conversation} />},
  streaming: {app: <Transcript entries={[...conversation.slice(0, 3), {id: 'e', kind: 'assistant', status: 'streaming', text: 'Found it. When the network is slow, `charge()` calls itself again and never counts the tries, so one slow'}]} />},
  markdown: {app: <Transcript entries={[conversation[0]!, {id: 'e', kind: 'assistant', status: 'done', label: 'atlas-2', text: answer}]} />},
  'tools running': {app: <Transcript entries={[conversation[0]!, {id: 'c', kind: 'tools', calls: [
    {id: '1', name: 'Edit', summary: 'src/pay/charge.ts', status: 'success', changes: {added: 2, removed: 2}, result: 'approved'},
    {id: '2', name: 'Run', summary: 'pnpm test charge --repeat 20', status: 'running', startedAt: Date.now() - 4200, output: '12 of 20 passed\n14 of 20 passed'},
    {id: '3', name: 'Run', summary: 'pnpm lint', status: 'running'},
    {id: '4', name: 'Read', summary: 'src/pay/refund.ts', status: 'pending'},
  ]}]} />},
  'calls inside calls': {app: <Transcript entries={[{id: 'c', kind: 'tools', calls: [
    {id: '1', name: 'Task', summary: 'Look into the payment tests', status: 'success', durationMs: 64_000, children: [
      {id: '1a', name: 'Read', summary: 'test/charge.test.ts', status: 'success', durationMs: 12},
      {id: '1b', name: 'Task', summary: 'Try it twenty times', status: 'success', durationMs: 41_000, children: [{id: '1b1', name: 'Run', summary: 'pnpm test charge', status: 'error', durationMs: 6100, output: Array.from({length: 50}, (_, i) => `line ${i + 1} of the output`).join('\n')}]},
      {id: '1c', name: 'Search', summary: 'tries', status: 'cancelled'},
    ]},
  ]}]} maxOutputLines={3} />},
  'stopped and failed': {app: <Transcript entries={[
    {id: 'a', kind: 'user', text: 'Fix the test'},
    {id: 'b', kind: 'assistant', status: 'cancelled', text: 'I would start with'},
    {id: 'c', kind: 'note', text: 'You switched to atlas-2'},
    {id: 'd', kind: 'user', text: 'Go on'},
    {id: 'e', kind: 'assistant', status: 'error', text: '', error: 'The connection was lost. Try again.'},
  ]} />},
  plan: {app: <><Transcript entries={conversation.slice(0, 2)} /><PlanList title="Fix the payment test" items={plan} /></>},
  thinking: {app: <><Transcript entries={conversation.slice(0, 1)} /><ThinkingIndicator startedAt={Date.now() - 4200} hint="esc to stop" /></>},
};
