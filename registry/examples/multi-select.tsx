// slashtui multi-select-demo 0.1.0 https://slashui.dev/docs/multi-select
import {useExit} from '@slashtui/core';
import {MultiSelect, type MultiSelectProps} from '../ui/multi-select.js';

const checks = [
  {value: 'types', label: 'Types'},
  {value: 'lint', label: 'Lint'},
  {value: 'unit', label: 'Unit tests', hint: '214 of them'},
  {value: 'browser', label: 'Browser tests', hint: 'Takes about a minute'},
];

export function MultiSelectDemo({label = 'Checks before every deploy'}: Partial<MultiSelectProps<string>>) {
  const exit = useExit();
  return (
    <MultiSelect
      label={label}
      options={checks}
      defaultValue={['types', 'lint']}
      min={1}
      flag="--checks"
      onSubmit={() => exit()} // it gets a list, like ['types', 'lint']
      onCancel={() => exit(1)}
    />
  );
}
