// slashtui table-demo 0.1.0 https://slashui.dev/docs/table
import {useExit} from '@slashtui/core';
import {useState} from 'react';
import {KeyValueList} from '../ui/key-value-list.js';
import {Table, type Column} from '../ui/table.js';

const services = [
  {name: 'atlas-api', status: 'live', requests: 128_403, region: 'Frankfurt', deployed: '2 hours ago'},
  {name: 'atlas-web', status: 'live', requests: 98_120, region: 'Virginia', deployed: 'yesterday'},
  {name: 'receipts', status: 'failing', requests: 14, region: 'Frankfurt', deployed: '3 minutes ago'},
  {name: 'nightly-report', status: 'asleep', requests: 0, region: 'Tokyo', deployed: 'last month'},
];
type Service = (typeof services)[number];
const tones: Record<string, 'success' | 'danger'> = {live: 'success', failing: 'danger'};
const columns: Column<Service>[] = [
  {key: 'name', header: 'Service'},
  {key: 'status', header: 'Status', format: status => [{text: status, tone: tones[status] ?? 'muted'}]},
  {key: 'requests', header: 'Requests', format: count => count.toLocaleString('en')},
  {key: 'region', header: 'Region', priority: 9}, // the first to go in a narrow window
  {key: 'deployed', header: 'Deployed'},
];

/** Without onSelect it's a list to look at: await print(<Table columns={columns} rows={services} />) */
export function TableDemo() {
  const exit = useExit();
  const [chosen, setChosen] = useState<Service>();
  if (chosen) return <KeyValueList items={[{key: 'Service', value: chosen.name}, {key: 'Address', value: `https://${chosen.name}.example.com`}]} />;
  const open = (service: Service) => {
    setChosen(service);
    exit();
  };
  return <Table columns={columns} rows={services} rowId={({name}) => name} onSelect={open} />;
}
