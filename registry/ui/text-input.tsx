// slashtui text-input 0.1.0 https://slashui.dev/docs/text-input
import {useTextEntry, type TextEntryOptions} from '@slashtui/core';
import {useInside} from './box.js';
import {Field, Typed} from './field.js';

export interface TextInputProps extends Omit<TextEntryOptions, 'width'> {
  /** An example, while it's empty. */
  placeholder?: string;
  /** One row under it: what's allowed, or where it's used. */
  hint?: string;
}

/** One value that someone types. After Enter it's one row: `✓ Project name  atlas`. */
export function TextInput({placeholder, hint, ...options}: TextInputProps) {
  const entry = useTextEntry({...options, width: useInside() - 2});
  const hiddenRows = entry.above + entry.below;
  return (
    <Field
      label={options.label}
      question={entry}
      hint={hint}
      value={entry.empty ? '' : entry.rows.join('\n')}
      titleRight={hiddenRows > 0 ? [{text: `${hiddenRows} more`, tone: 'muted'}] : undefined}
      disabled={options.disabled}
    >
      <Typed entry={entry} placeholder={placeholder} />
    </Field>
  );
}
