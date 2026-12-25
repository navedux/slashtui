import {keys} from '@slashtui/core/testing';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {useHints, type Command} from '@slashtui/core';
import {noop, type States} from './kit.js';

export const commands: Command[] = [
  {id: 'review', label: 'Review', hint: 'Check the changes before you commit'},
  {id: 'resume', label: 'Resume', hint: 'Go back to an earlier session'},
  {id: 'reset', label: 'Reset', hint: 'Clear this conversation'},
  {id: 'model', label: 'Model', hint: 'Pick another model'},
];
const files = ['src/pay/charge.ts', 'src/pay/network.ts', 'test/charge.test.ts'];
const mentions = (query: string) => files.filter(file => file.includes(query)).map(file => ({id: file, label: file}));

function Status({working = false}: {working?: boolean}) {
  return <TokenStatusBar hints={useHints()} model="atlas-2" contextUsed={6000} contextLimit={200_000} status={working ? 'working' : 'idle'} />;
}
const shared = {commands, mentions, onSubmit: noop, placeholder: 'Ask for a change, or type / for commands'};

export const states: States = {
  empty: {part: 'prompt-box', app: <><PromptBox {...shared} /><Status /></>},
  typing: {part: 'prompt-box', app: <><PromptBox {...shared} /><Status /></>, press: ['The payment test fails about one time in five. Find out why, and when you know, stop after one retry.']},
  'menu open': {part: 'prompt-box', app: <><PromptBox {...shared} /><Status /></>, press: ['/re']},
  files: {part: 'prompt-box', app: <><PromptBox {...shared} /><Status /></>, press: ['look at @pay']},
  'no match': {part: 'prompt-box', app: <><PromptBox {...shared} /><Status /></>, press: ['/deploy']},
  working: {part: 'prompt-box', app: <><PromptBox {...shared} busy /><Status working /></>, press: ['also check the refund path']},
  queued: {part: 'prompt-box', app: <><PromptBox {...shared} busy /><Status working /></>, press: ['also check the refund path', keys.enter, 'and then']},
  disabled: {part: 'prompt-box', app: <><PromptBox {...shared} disabled placeholder="Connecting" /><Status /></>},
  'with a mode': {part: 'prompt-box', app: <><PromptBox {...shared} modes={[{id: 'plan', label: 'plan'}, {id: 'auto', label: 'auto'}]} /><Status /></>},
  leaving: {part: 'prompt-box', app: <><PromptBox {...shared} /><Status /></>, press: [keys.ctrl('c')]},
};
