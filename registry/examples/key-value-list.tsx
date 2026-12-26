// slashtui key-value-list-demo 0.1.0 https://slashui.dev/docs/key-value-list
import {KeyValueList} from '../ui/key-value-list.js';

export function KeyValueListDemo() {
  return (
    <KeyValueList
      items={[
        {key: 'Service', value: 'atlas-api'},
        {key: 'Status', value: 'live', tone: 'success'},
        {key: 'Region', value: 'Frankfurt'},
        {key: 'Address', value: 'https://atlas-api.example.com'},
        {key: 'Last change', value: 'A failed payment is tried again only once, and the person sees why it failed.'},
      ]}
    />
  );
}
