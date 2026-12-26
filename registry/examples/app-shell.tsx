// slashtui app-shell-demo 0.1.0 https://slashui.dev/docs/app-shell
import {useExit, useHints, useKeys} from '@slashtui/core';
import {useState} from 'react';
import {AppShell} from '../ui/app-shell.js';
import {LogView, type LogViewLine} from '../ui/log-view.js';
import {Tabs} from '../ui/tabs.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';

const texts = {
  api: ['GET /carts/42 200 in 12 ms', 'POST /pay 200 in 180 ms', 'POST /pay is slow: 2.4 s'],
  worker: ['worker picked up receipt 9134', 'receipt 9134 is sent', 'worker waits for the next one'],
};
const linesOf = (texts: string[]): LogViewLine[] => Array.from({length: 60}, (_, i) => ({time: `12:04:${String(i).padStart(2, '0')}`, text: texts[i % texts.length]!}));
const logs = {api: linesOf(texts.api), worker: linesOf(texts.worker)};

export function AppShellDemo() {
  const exit = useExit();
  const [active, setActive] = useState('api');
  useKeys([{keys: ['q'], command: 'quit', description: 'quit'}], () => exit());
  return (
    <AppShell
      header={<Tabs tabs={[{id: 'api', label: 'atlas-api'}, {id: 'worker', label: 'worker'}]} activeId={active} onChange={setActive} />}
      status={<TokenStatusBar hints={useHints()} />}
    >
      {rows => <LogView key={active} lines={logs[active as keyof typeof logs]} height={rows - 1} follow />}
    </AppShell>
  );
}
