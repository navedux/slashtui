import {useHints} from '@slashtui/core';
import {keys} from '@slashtui/core/testing';
import {DiffApproval} from '../ui/diff-approval.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {after, before, noop, type States} from './kit.js';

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
  'an edit': {app: <>{edit}<Status /></>},
  'a command': {app: <>{run}<Status /></>},
  'a risky command': {app: <>{risky}<Status /></>},
  'after no': {app: <>{edit}<Status /></>, press: [400, keys.right, keys.enter, 'use a loop']},
  'while someone types': {app: <>{edit}{prompt}<Status /></>, press: ['wait, first']},
  'two at once': {app: <>{run}{risky}<Status /></>},
};
