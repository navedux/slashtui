// slashtui option-rows-demo 0.1.0 https://slashui.dev/docs/option-rows
import {useExit, useSelect, useTheme, type SelectOptions} from '@slashtui/core';
import {Field} from '../ui/field.js';
import {longestOf, OptionRows} from '../ui/option-rows.js';

const versions = [
  {value: '4.2.1', label: '4.2.1', hint: 'Only one retry for a failed payment', when: '2 hours ago', isLive: true},
  {value: '4.2.0', label: '4.2.0', hint: 'Refunds in two steps', when: 'yesterday', isLive: false},
  {value: '4.1.6', label: '4.1.6', hint: 'A new queue for receipts', when: 'last week', isLive: false},
];

/** Your own list. useSelect() has the keys, and each row says more than a Select does. */
function VersionList(options: Omit<SelectOptions<string>, 'options'>) {
  const select = useSelect({...options, options: versions});
  const {icons} = useTheme();
  const rows = versions.map(({value, when, isLive, ...version}) => ({
    ...version,
    id: value,
    right: when,
    mark: {text: isLive ? icons.current : ' ', tone: 'success' as const},
    focused: select.current?.value === value,
  }));
  return (
    <Field label={options.label} question={select}>
      <OptionRows rows={rows} above={0} below={0} labelWidth={longestOf(versions.map(({label}) => label))} />
    </Field>
  );
}

export function OptionRowsDemo() {
  const exit = useExit();
  return <VersionList label="Go back to" flag="--version" onSubmit={() => exit()} onCancel={() => exit(1)} />;
}
