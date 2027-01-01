// slashui multi-select 0.1.0 https://slashui.dev/docs/multi-select
import {useMultiSelect, useTheme, type MultiSelectOptions} from '@slashtui/core';
import {Field} from './field.js';
import {longestOf, OptionRows} from './option-rows.js';
import {Text} from './text.js';

export interface MultiSelectProps<Value extends string> extends MultiSelectOptions<Value> {
  /** One row under it. */
  hint?: string;
  emptyMessage?: string;
}

/** Several answers from a list. Space marks one, `a` marks all of them. */
export function MultiSelect<Value extends string>({hint, emptyMessage = 'Nothing to choose from', ...options}: MultiSelectProps<Value>) {
  const select = useMultiSelect(options);
  const {icons, draw} = useTheme();
  const chosen = `${select.count} of ${options.options.length}`;
  return (
    <Field label={options.label} question={select} hint={hint} value={chosen} titleRight={[{text: chosen, tone: 'muted'}]} disabled={options.disabled}>
      {select.total === 0 && <Text tone="muted">{`  ${emptyMessage}`}</Text>}
      <OptionRows
        rows={select.rows.map(({option, focused, checked}) => ({
          ...option,
          id: option.value,
          focused,
          // Where the accent is inside out, the whole row is.
          mark: {text: checked ? icons.checked : icons.unchecked, tone: focused && draw === 'default' ? 'accent' : checked ? draw : 'muted'},
        }))}
        above={select.above}
        below={select.below}
        labelWidth={longestOf(options.options.map(({label}) => label))}
      />
    </Field>
  );
}
