// slashtui select 0.1.0 https://slashui.dev/docs/select
import {useSelect, type SelectOptions} from '@slashtui/core';
import {Field} from './field.js';
import {longestOf, OptionRows} from './option-rows.js';
import {Text} from './text.js';

export interface SelectProps<Value extends string> extends Omit<SelectOptions<Value>, 'filter' | 'loading'> {
  /** One row under it. */
  hint?: string;
  emptyMessage?: string;
}

/** One answer from a short list. `onChange` follows the pointer, so an app can show what each one would do. */
export function Select<Value extends string>({hint, emptyMessage = 'Nothing to choose from', ...options}: SelectProps<Value>) {
  const select = useSelect(options);
  return (
    <Field label={options.label} question={select} hint={hint} value={select.current?.label} disabled={options.disabled}>
      {select.total === 0 && <Text tone="muted">{`  ${emptyMessage}`}</Text>}
      <OptionRows
        rows={select.rows.map(({option, focused}) => ({...option, id: option.value, focused}))}
        above={select.above}
        below={select.below}
        labelWidth={longestOf(options.options.map(({label}) => label))}
      />
    </Field>
  );
}
