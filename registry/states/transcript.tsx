import {DiffView} from '../ui/diff-view.js';
import {PlanList, type PlanStep} from '../ui/plan-list.js';
import {Stack} from '../ui/stack.js';
import {ThinkingIndicator} from '../ui/thinking-indicator.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import type {ToolCall} from '../ui/tool-call-tree.js';
import {Transcript, type TranscriptEntry} from '../ui/transcript.js';
import {after, before, hard, type States} from './kit.js';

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
  conversation: {part: 'transcript', app: <Transcript entries={conversation} />},
  streaming: {part: 'streaming-turn', app: <Transcript entries={[...conversation.slice(0, 3), {id: 'e', kind: 'assistant', status: 'streaming', text: 'Found it. When the network is slow, `charge()` calls itself again and never counts the tries, so one slow'}]} />},
  markdown: {part: 'streaming-turn', app: <Transcript entries={[conversation[0]!, {id: 'e', kind: 'assistant', status: 'done', label: 'atlas-2', text: answer}]} />},
  'tools running': {part: 'tool-call-tree', app: <Transcript entries={[conversation[0]!, {id: 'c', kind: 'tools', calls: [
    {id: '1', name: 'Edit', summary: 'src/pay/charge.ts', status: 'success', changes: {added: 2, removed: 2}, result: 'approved'},
    {id: '2', name: 'Run', summary: 'pnpm test charge --repeat 20', status: 'running', startedAt: Date.now() - 4200, output: '12 of 20 passed\n14 of 20 passed'},
    {id: '3', name: 'Run', summary: 'pnpm lint', status: 'running'},
    {id: '4', name: 'Read', summary: 'src/pay/refund.ts', status: 'pending'},
  ]}]} />},
  'calls inside calls': {part: 'tool-call-tree', app: <Transcript entries={[{id: 'c', kind: 'tools', calls: [
    {id: '1', name: 'Task', summary: 'Look into the payment tests', status: 'success', durationMs: 64_000, children: [
      {id: '1a', name: 'Read', summary: 'test/charge.test.ts', status: 'success', durationMs: 12},
      {id: '1b', name: 'Task', summary: 'Try it twenty times', status: 'success', durationMs: 41_000, children: [{id: '1b1', name: 'Run', summary: 'pnpm test charge', status: 'error', durationMs: 6100, output: Array.from({length: 50}, (_, i) => `line ${i + 1} of the output`).join('\n')}]},
      {id: '1c', name: 'Search', summary: 'tries', status: 'cancelled'},
    ]},
  ]}]} maxOutputLines={3} />},
  'stopped and failed': {part: 'transcript', app: <Transcript entries={[
    {id: 'a', kind: 'user', text: 'Fix the test'},
    {id: 'b', kind: 'assistant', status: 'cancelled', text: 'I would start with'},
    {id: 'c', kind: 'note', text: 'You switched to atlas-2'},
    {id: 'd', kind: 'user', text: 'Go on'},
    {id: 'e', kind: 'assistant', status: 'error', text: '', error: 'The connection was lost. Try again.'},
  ]} />},
  plan: {part: 'plan-list', app: <><Transcript entries={conversation.slice(0, 2)} /><PlanList title="Fix the payment test" items={plan} /></>},
  thinking: {part: 'thinking-indicator', app: <><Transcript entries={conversation.slice(0, 1)} /><ThinkingIndicator startedAt={Date.now() - 4200} hint="esc to stop" /></>},
  'a long plan': {part: 'plan-list', app: <PlanList title="Move the checkout" items={Array.from({length: 12}, (_, i): PlanStep => ({id: String(i), label: `Step ${i + 1} of the work`, status: i < 5 ? 'done' : i === 5 ? 'active' : 'todo'}))} />},
  shimmer: {part: 'thinking-indicator', app: <ThinkingIndicator variant="shimmer" />},
  'a diff': {part: 'diff-view', app: <DiffView filename="src/pay/charge.ts" before={before} after={after} highlightWords />},
  'a diff side by side': {part: 'diff-view', app: <DiffView filename="src/pay/charge.ts" before={before} after={after} mode="split" />},
  'where things stand': {part: 'token-status-bar', app: (
    <Stack gap={0}>
      <TokenStatusBar model="atlas-2" inputTokens={31_000} outputTokens={5200} contextUsed={36_200} contextLimit={200_000} costUsd={0.42} branch="main" mode="plan" printInLogs />
      <TokenStatusBar model="atlas-2" contextUsed={171_000} contextLimit={200_000} hints={[{keys: 'esc', label: 'stop'}]} status="working" startedAt={Date.now() - 12_000} />
      <TokenStatusBar model="atlas-2" status="error" />
    </Stack>
  )},
  'other scripts': {part: 'transcript', foreign: true, app: <Transcript entries={[
    {id: 'a', kind: 'user', text: `Rename ${hard} please`},
    {id: 'b', kind: 'assistant', status: 'done', text: `| Name | Note |\n|---|---|\n| ${hard} | wide |\n| plain | narrow |\n\nDone: \`${hard}\`.`},
    {id: 'c', kind: 'tools', calls: [
      {id: '1', name: 'Edit', summary: `src/${hard}.ts`, status: 'success', changes: {added: 1, removed: 1}, result: 'approved'},
      {id: '2', name: 'Run', summary: 'pnpm test', status: 'error', durationMs: 900, output: `${hard} ${hard} ${hard}`},
    ]},
  ]} />},
};
