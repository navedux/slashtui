import {useHints, useToast, type Command, type ToastInput} from '@slashtui/core';
import {keys} from '@slashtui/core/testing';
import {useEffect} from 'react';
import {AppShell} from '../ui/app-shell.js';
import {CommandPalette} from '../ui/command-palette.js';
import {KeyValueList} from '../ui/key-value-list.js';
import {LogView, type LogViewLine} from '../ui/log-view.js';
import {PromptBox} from '../ui/prompt-box.js';
import {SplitPane} from '../ui/split-pane.js';
import {Table} from '../ui/table.js';
import {Tabs} from '../ui/tabs.js';
import {Toasts} from '../ui/toast.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {hard, noop, type States} from './kit.js';

const commands: Command[] = [
  {id: 'new', label: 'New conversation', shortcut: 'ctrl+n'},
  {id: 'model', label: 'Change the model', hint: 'Atlas 2'},
  {id: 'theme', label: 'Change the theme', keywords: ['colour', 'dark', 'light']},
  {id: 'branch', label: 'Switch branch', hint: 'pay/charge-twice', group: 'Git'},
  {id: 'commit', label: 'Commit what changed', hint: '3 files', group: 'Git'},
  {id: 'push', label: 'Push', hint: 'Nothing to push', group: 'Git', disabled: true},
  {id: 'tests', label: 'Run the tests', shortcut: 'ctrl+t', group: 'Checks'},
  {id: 'types', label: 'Check the types', group: 'Checks'},
  {id: 'help', label: 'Every key', shortcut: '?', group: 'Help'},
];
const tabs = [{id: 'open', label: 'Open', badge: 3}, {id: 'review', label: 'In review', badge: 12}, {id: 'closed', label: 'Closed'}, {id: 'archive', label: 'Archive', disabled: true}];
const lines: LogViewLine[] = Array.from({length: 40}, (_, i) => ({
  time: `12:04:${String(i + 10).padStart(2, '0')}`,
  level: (['info', 'info', 'warn', 'info', 'error'] as const)[i % 5]!,
  text: ['GET /carts/42 200 in 12 ms', 'POST /pay 200 in 180 ms', 'POST /pay is slow: 2.4 s', 'worker picked up receipt 9134', 'POST /pay 502: the bank did not answer'][i % 5]!,
}));
const services = ['atlas-api', 'atlas-web', 'receipts', 'nightly-report'].map((name, i) => ({name, requests: [128_403, 98_120, 14, 0][i]!}));
const list = <Table columns={[{key: 'name', header: 'Service'}, {key: 'requests', header: 'Requests'}]} rows={services} onSelect={noop} />;
const facts = <KeyValueList items={[{key: 'Service', value: 'atlas-api'}, {key: 'Region', value: 'Frankfurt'}, {key: 'Status', value: 'live', tone: 'success'}]} />;

function Status() {
  return <TokenStatusBar hints={useHints()} />;
}
function Say({these}: {these: readonly ToastInput[]}) {
  const show = useToast();
  useEffect(() => {
    for (const toast of these) show({durationMs: 60_000, ...toast});
  }, [show, these]);
  return null;
}
const three: ToastInput[] = [
  {message: 'Saved', tone: 'success'},
  {message: 'Deleted the branch pay/refunds', action: {label: 'undo', key: 'ctrl+z', run: noop}},
  {message: "Couldn't send the report", description: 'The network is down. It stays here, and goes out when the network is back.', tone: 'danger'},
];
const strange: ToastInput[] = [{message: hard, description: hard, tone: 'warning', action: {label: hard, key: 'ctrl+z', run: noop}}];
const {down, tab, right, ctrl} = keys;

export const states: States = {
  'a palette': {part: 'command-palette', app: <><PromptBox onSubmit={noop} /><CommandPalette commands={commands} recentIds={['tests', 'branch']} /></>, press: [ctrl('k'), down], keeps: ['Recent', '❯ Switch branch', 'New conversation']},
  'a palette, searching': {part: 'command-palette', app: <CommandPalette commands={commands} />, press: [ctrl('k'), 'the', down], keeps: ['❯ Change the model']},
  'a palette that finds nothing': {part: 'command-palette', app: <CommandPalette commands={commands} />, press: [ctrl('k'), 'lunch'], keeps: ['No command matches "lunch"']},
  'two panes': {part: 'split-pane', app: <><SplitPane collapseBelow="standard" leftTitle="Services" rightTitle="atlas-api" left={list} right={facts} /><Status /></>, keeps: ['Services', '❯ atlas-api']},
  'the other pane': {part: 'split-pane', app: <><SplitPane collapseBelow="standard" leftTitle="Services" rightTitle="Log" height={9} left={list} right={<LogView lines={lines} height={6} follow />} /><Status /></>, press: [tab], keeps: ['Following, 40 lines'], spoken: ['Log', 'POST /pay is slow']},
  'one pane at a time': {part: 'split-pane', app: <SplitPane leftTitle="Services" rightTitle="atlas-api" left={list} right={facts} />, press: [tab]},
  tabs: {part: 'tabs', app: <><Tabs tabs={tabs} activeId="review" onChange={noop} /><Status /></>, keeps: ['In review']},
  'more tabs than fit': {part: 'tabs', app: <Tabs tabs={['Overview', 'Deployments', 'Logs', 'Metrics', 'Environment', 'Domains', 'Members', 'Billing', 'Settings'].map(label => ({id: label, label}))} onChange={noop} />, press: [right]},
  'tabs in other scripts': {part: 'tabs', foreign: true, app: <Tabs tabs={[{id: 'a', label: 'Plain'}, {id: 'b', label: hard, badge: 3}]} activeId="b" />},
  'three messages': {part: 'toast', app: <><PromptBox onSubmit={noop} /><Status /><Toasts /><Say these={three} /></>, keeps: ['Saved', 'ctrl+z undo'], spoken: ['Saved', 'ctrl+z to undo']},
  'a message in other scripts': {part: 'toast', foreign: true, app: <><Toasts /><Say these={strange} /></>},
  'a whole window': {part: 'app-shell', rows: 24, app: <AppShell header={<Tabs tabs={tabs} />} status={<Status />}>{rows => <LogView lines={lines} height={rows - 1} follow />}</AppShell>, keeps: ['Open', 'Following, 40 lines'], spoken: ['Open 3, tab 1 of 4', 'POST /pay is slow']},
};
