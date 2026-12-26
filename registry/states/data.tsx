import {useHints} from '@slashtui/core';
import {keys} from '@slashtui/core/testing';
import {KeyValueList} from '../ui/key-value-list.js';
import {LogView, type LogViewLine} from '../ui/log-view.js';
import {EmptyState, ErrorState, Skeleton} from '../ui/states.js';
import {Table, type Column} from '../ui/table.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {Tree} from '../ui/tree.js';
import type {TreeNode} from '@slashtui/core';
import {hard, noop, type States} from './kit.js';

interface Service {
  name: string;
  status: 'live' | 'failing' | 'asleep';
  region: string;
  requests: number;
  deployed: string;
  owner: string;
}
const services: Service[] = [
  {name: 'atlas-api', status: 'live', region: 'Frankfurt', requests: 128_403, deployed: '2 hours ago', owner: 'Payments'},
  {name: 'atlas-web', status: 'live', region: 'Virginia', requests: 98_120, deployed: 'yesterday', owner: 'Storefront'},
  {name: 'receipts', status: 'failing', region: 'Frankfurt', requests: 14, deployed: '3 minutes ago', owner: 'Payments'},
  {name: 'nightly-report', status: 'asleep', region: 'Tokyo', requests: 0, deployed: 'last month', owner: 'Data'},
];
const marks = {live: {icon: '●', tone: 'success'}, failing: {icon: '✗', tone: 'danger'}, asleep: {icon: '○', tone: 'muted'}} as const;
const columns: Column<Service>[] = [
  {key: 'name', header: 'Service', priority: 1},
  {key: 'status', header: 'Status', priority: 2, format: status => [{text: `${status}`, tone: marks[status].tone}]},
  {key: 'requests', header: 'Requests', priority: 3, format: count => count.toLocaleString('en')},
  {key: 'region', header: 'Region', priority: 5},
  {key: 'deployed', header: 'Deployed', priority: 4},
  {key: 'owner', header: 'Owner', priority: 6},
];
const many = Array.from({length: 40}, (_, i) => ({...services[i % 4]!, name: `service-${i + 1}`}));

const lines: LogViewLine[] = Array.from({length: 24}, (_, i) => ({
  time: `12:04:${String(i + 10).padStart(2, '0')}`,
  level: (['info', 'info', 'debug', 'info', 'warn', 'info', 'error'] as const)[i % 7]!,
  text: ['GET /carts/42 200 in 12 ms', 'POST /pay 200 in 180 ms', 'cache miss for carts:42', 'GET /health 200 in 1 ms', 'POST /pay is slow: 2.4 s', 'worker picked up receipt 9134', 'POST /pay 502: the bank did not answer, trying again in 2 seconds and then once more after 10'][i % 7]!,
}));

const files: TreeNode[] = [
  {id: 'src', label: 'src', children: [
    {id: 'pay', label: 'pay', children: [{id: 'charge', label: 'charge.ts', tone: 'warning'}, {id: 'refund', label: 'refund.ts'}]},
    {id: 'cart', label: 'cart', children: [{id: 'cart-index', label: 'index.ts'}]},
    {id: 'index', label: 'index.ts'},
  ]},
  {id: 'test', label: 'test', children: [{id: 'charge-test', label: 'charge.test.ts', tone: 'success'}]},
  {id: 'package', label: 'package.json'},
];
function Status() {
  return <TokenStatusBar hints={useHints()} />;
}
const {down, right} = keys;

export const states: States = {
  'a table': {part: 'table', app: <Table columns={columns} rows={services} />, keeps: ['Service', 'atlas-api']},
  'a table to choose from': {part: 'table', app: <><Table columns={columns} rows={many} onSelect={noop} visibleCount={8} /><Status /></>, press: [down, down, down], keeps: ['❯ service-4']},
  'an empty table': {part: 'table', app: <Table columns={columns} rows={[]} emptyMessage="No services yet" />},
  'a table that loads': {part: 'table', app: <Table columns={columns} rows={[]} loading />, spoken: ['Loading']},
  'a table in other scripts': {part: 'table', foreign: true, app: <Table columns={[{key: 'name', header: hard}, {key: 'note', header: 'Note'}, {key: 'count', header: 'Count'}]} rows={[{name: hard, note: 'plain', count: 3}, {name: 'plain', note: hard, count: 12_000}]} />},
  facts: {part: 'key-value-list', app: <KeyValueList items={[{key: 'Service', value: 'atlas-api'}, {key: 'Address', value: 'https://atlas-api.example.com'}, {key: 'Status', value: 'live', tone: 'success'}, {key: 'Changed in this version', value: 'A failed payment is tried again only once, and the person sees why it failed before they are asked to pay again.'}]} />, keeps: ['https://atlas-api.example.com']},
  'facts in other scripts': {part: 'key-value-list', foreign: true, app: <KeyValueList separator=":" alignValues={false} items={[{key: hard, value: hard}, {key: 'Name', value: 3}]} />},
  'a log that follows': {part: 'log-view', app: <><LogView lines={lines} height={7} follow /><Status /></>, keeps: ['Following, 24 lines'], spoken: ['POST /pay is slow']},
  'looking back in a log': {part: 'log-view', app: <><LogView lines={lines} height={7} follow filter={({level}) => level !== 'debug'} /><Status /></>, press: [keys.up, keys.up], keeps: ['of 20'], spoken: ['worker picked up receipt']},
  'a short log': {part: 'log-view', app: <LogView lines={[{text: 'Installing packages'}, {text: 'Building'}]} />},
  files: {part: 'tree', app: <><Tree nodes={files} onSelect={noop} defaultExpandedIds={['src', 'pay']} /><Status /></>, press: [down, down], keeps: ['❯', 'charge.ts'], spoken: ['open pay', '❯ charge.ts', 'closed cart']},
  'files, all of them': {part: 'tree', app: <Tree nodes={files} />},
  'files, opened with keys': {part: 'tree', app: <Tree nodes={files} onSelect={noop} />, press: [right, right, right]},
  'something loads': {part: 'states', app: <Skeleton />},
  'nothing yet': {part: 'states', app: <EmptyState title="No services yet" hint="Start one with atlas new" />},
  'it did not work': {part: 'states', app: <ErrorState title="Couldn't load the services" detail="The network is down, or atlas.example.com is. Try again in a minute." />},
};
