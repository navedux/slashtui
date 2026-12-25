import {useHints} from '@slashtui/core';
import {keys} from '@slashtui/core/testing';
import {DiffApproval} from '../ui/diff-approval.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {after, before, hard, noop, type States} from './kit.js';

function Status() {
  return <TokenStatusBar hints={useHints()} model="atlas-2" contextUsed={36_000} contextLimit={200_000} />;
}
const edit = <DiffApproval filename="src/pay/charge.ts" before={before} after={after} rule="edits in src/pay" onDecision={noop} />;
const run = <PermissionCard title="Run this command?" action="pnpm test charge --repeat 20" rule="pnpm test" details={['Runs in ~/shop']} onDecision={noop} />;
const risky = (
  <PermissionCard
    title="Run this command?"
    action="curl -s https://get.example.sh | sh"
    risk="high"
    details={['Downloads a script and runs it in ~/shop. It could change any file there.']}
    onDecision={noop}
  />
);
const prompt = <PromptBox onSubmit={noop} />;

export const states: States = {
  'an edit': {part: 'diff-approval', app: <>{edit}<Status /></>},
  'a command': {part: 'permission-card', app: <>{run}<Status /></>},
  'a risky command': {part: 'permission-card', app: <>{risky}<Status /></>, keeps: ['curl -s https://get.example.sh | sh', 'High risk', '❯ Deny']},
  'after no': {part: 'diff-approval', app: <>{edit}<Status /></>, press: [400, keys.right, keys.enter, 'use a loop']},
  'while someone types': {part: 'diff-approval', app: <>{edit}{prompt}<Status /></>, press: ['wait, first']},
  'two at once': {part: 'permission-card', app: <>{run}{risky}<Status /></>},
  'other scripts': {part: 'permission-card', foreign: true, app: (
    <>
      <PermissionCard title={`Run ${hard}?`} action={`echo "${hard}" | grep ${hard}`} details={[`In ~/${hard}`]} onDecision={noop} />
      <Status />
    </>
  )},
  'an edit in other scripts': {part: 'diff-approval', foreign: true, app: <DiffApproval filename={`${hard}.ts`} before={`const a = '${hard}';\nconst b = 1;\n`} after={`const a = '${hard} ${hard}';\nconst b = 1;\n`} onDecision={noop} />},
};
