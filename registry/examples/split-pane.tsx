// slashtui split-pane-demo 0.1.0 https://slashui.dev/docs/split-pane
import {useState} from 'react';
import {KeyValueList} from '../ui/key-value-list.js';
import {SplitPane, type SplitPaneProps} from '../ui/split-pane.js';
import {Table} from '../ui/table.js';

const services = [
  {name: 'atlas-api', region: 'Frankfurt', requests: 128_403},
  {name: 'atlas-web', region: 'Virginia', requests: 98_120},
  {name: 'receipts', region: 'Frankfurt', requests: 14},
];

export function SplitPaneDemo({ratio = 0.4}: Partial<SplitPaneProps>) {
  const [at, setAt] = useState(0);
  const service = services[at]!;
  return (
    <SplitPane
      ratio={ratio}
      collapseBelow="standard"
      leftTitle="Services"
      rightTitle={service.name}
      left={<Table columns={[{key: 'name', header: 'Service'}]} rows={services} selectedIndex={at} onChange={setAt} onSelect={() => {}} />}
      right={<KeyValueList items={[{key: 'Region', value: service.region}, {key: 'Requests', value: service.requests.toLocaleString('en')}]} />}
    />
  );
}
