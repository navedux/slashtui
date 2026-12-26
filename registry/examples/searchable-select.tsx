// slashtui searchable-select-demo 0.1.0 https://slashui.dev/docs/searchable-select
import {useExit} from '@slashtui/core';
import {SearchableSelect} from '../ui/searchable-select.js';

const branches = ['main', 'pay/charge-twice', 'pay/refunds', 'docs/first-steps', 'fix/empty-cart', 'fix/pay-button', 'try/new-queue', 'release/4.2', 'release/4.1'];
const ages = ['now', '2 hours ago', 'yesterday', '3 days ago', 'last week'];

export function SearchableSelectDemo() {
  const exit = useExit();
  return (
    <SearchableSelect
      label="Branch"
      placeholder="Find a branch"
      options={branches.map((branch, i) => ({value: branch, label: branch, hint: ages[i % ages.length]}))}
      flag="--branch"
      onSubmit={() => exit()} // it gets the value, like 'main'
      onCancel={() => exit(1)}
    />
  );
}
