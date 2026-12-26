// slashtui app-shell-demo 0.1.0 https://slashui.dev/docs/app-shell
import {noise, useExit, useHints, useKeys} from '@slashtui/core';
import {useState} from 'react';
import {AppShell} from '../ui/app-shell.js';
import {LogView} from '../ui/log-view.js';
import {Stack} from '../ui/stack.js';
import {Table} from '../ui/table.js';
import {Tabs} from '../ui/tabs.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {UsageChart} from '../ui/usage-chart.js';

const services = [
  {service: 'atlas-api', requests: 128_403, errors: '0.1%', region: 'Frankfurt', version: '4.2.1', deployed: '2 hours ago'},
  {service: 'atlas-web', requests: 98_120, errors: '0.4%', region: 'Virginia', version: '4.2.0', deployed: 'yesterday'},
  {service: 'receipts', requests: 14_006, errors: '3.8%', region: 'Frankfurt', version: '1.9.3', deployed: '3 minutes ago'},
];
const columns = (['service', 'requests', 'errors', 'region', 'version', 'deployed'] as const).map(key => ({key, header: key[0]!.toUpperCase() + key.slice(1)}));
const traffic = Array.from({length: 104}, (_, i) => 900 + 3300 * noise(i / 8, 4));
const texts = ['worker picked up receipt 9134', 'receipt 9134 is sent', 'worker waits for the next one'];
const lines = Array.from({length: 60}, (_, i) => ({time: `12:04:${String(i).padStart(2, '0')}`, text: texts[i % 3]!}));

export function AppShellDemo() {
  const exit = useExit();
  const [active, setActive] = useState('traffic');
  useKeys([{keys: ['q'], command: 'quit', description: 'quit'}], () => exit());
  return (
    <AppShell
      header={<Tabs tabs={[{id: 'traffic', label: 'Traffic'}, {id: 'worker', label: 'worker'}]} activeId={active} onChange={setActive} />}
      status={<TokenStatusBar hints={useHints()} />}
    >
      {rows => active === 'worker' ? <LogView lines={lines} height={rows - 1} follow /> : (
        <Stack gap={1}>
          <UsageChart title="4.2k" note="requests a minute" data={traffic} height={Math.max(2, rows - 8)} />
          <Table columns={columns} rows={services} />
        </Stack>
      )}
    </AppShell>
  );
}
