// slashtui searchable-select 0.1.0 https://slashui.dev/docs/searchable-select
import {useCapabilities, useSelect, type SelectOptions} from '@slashtui/core';
import {Box} from './box.js';
import {Field} from './field.js';
import {longestOf, OptionRows, SearchRow} from './option-rows.js';
import {Spinner} from './spinner.js';
import {Text} from './text.js';

export interface SearchableSelectProps<Value extends string> extends SelectOptions<Value> {
  placeholder?: string;
  /** One row under it. */
  hint?: string;
}

/** One answer from a long list. Typing finds it. */
export function SearchableSelect<Value extends string>({placeholder = 'Type to search', hint, filter = true, ...options}: SearchableSelectProps<Value>) {
  const select = useSelect({...options, filter});
  const {rows} = useCapabilities();
  const {query = {text: '', x: 0}, total, above, below} = select;
  const nothing = query.text ? `Nothing matches "${query.text}"` : 'Nothing to choose from';
  return (
    <Field
      label={options.label}
      question={select}
      hint={hint}
      value={select.current?.label}
      titleRight={query.text ? [{text: `${total} of ${options.options.length}`, tone: 'muted'}] : undefined}
      disabled={options.disabled}
    >
      <SearchRow query={query} placeholder={placeholder} />
      {rows >= 16 && <Box height={1} />}
      {total === 0 && (options.loading ? <Box paddingLeft={2}><Spinner label="Loading" /></Box> : <Text tone="muted" wrap="truncate">{`  ${nothing}`}</Text>)}
      <OptionRows
        rows={select.rows.map(({option, focused}) => ({...option, id: option.value, focused}))}
        above={above}
        below={below}
        labelWidth={longestOf(options.options.map(({label}) => label))}
        height={Math.max(1, select.height) - (total === 0 ? 1 : 0)}
      />
    </Field>
  );
}
