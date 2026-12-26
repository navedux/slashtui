// slashtui tabs-demo 0.1.0 https://slashui.dev/docs/tabs
import {useState} from 'react';
import {EmptyState} from '../ui/states.js';
import {Stack} from '../ui/stack.js';
import {Table} from '../ui/table.js';
import {Tabs} from '../ui/tabs.js';

const changes = {
  open: [{title: 'Stop after one retry', by: 'Mira'}, {title: 'Show why a payment failed', by: 'Sam'}, {title: 'Newer Node in CI', by: 'Jo'}],
  review: [{title: 'Refunds in two steps', by: 'Mira'}],
  closed: [],
};

export function TabsDemo() {
  const [active, setActive] = useState('open');
  const tabs = [
    {id: 'open', label: 'Open', badge: changes.open.length},
    {id: 'review', label: 'In review', badge: changes.review.length},
    {id: 'closed', label: 'Closed'},
  ];
  // Tabs draws only the names. What's under them is up to you.
  const rows = changes[active as keyof typeof changes];
  return (
    <Stack>
      <Tabs tabs={tabs} activeId={active} onChange={setActive} />
      {rows.length === 0 ? <EmptyState title="Nothing is closed yet" /> : <Table columns={[{key: 'title', header: 'Change'}, {key: 'by', header: 'By'}]} rows={rows} />}
    </Stack>
  );
}
