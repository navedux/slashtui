// slashtui model-selector 0.1.0 https://slashui.dev/docs/model-selector
import {formatCount, textWidth} from '@slashtui/core';
import {SearchableSelect, type SearchableSelectProps} from './searchable-select.js';

export interface Model {
  id: string;
  name: string;
  provider: string;
  /** How much it can keep in mind, in tokens. */
  contextSize?: number;
  /** "Fastest", "Needs a key". */
  note?: string;
  disabled?: boolean;
}

export interface ModelSelectorProps extends Omit<SearchableSelectProps<string>, 'label' | 'options' | 'filter'> {
  models: readonly Model[];
  label?: string;
}

/** Which model to use. A search finds it by its name, its maker or its note. */
export function ModelSelector({models, label = 'Model', placeholder = 'Find a model', ...props}: ModelSelectorProps) {
  const widest = Math.max(0, ...models.map(({provider}) => textWidth(provider)));
  const options = models.map(({id, name, provider, contextSize, note = '', disabled}) => ({
    value: id,
    label: name,
    hint: `${provider}${' '.repeat(widest - textWidth(provider))}  ${(contextSize ? formatCount(contextSize) : '').padStart(5)}  ${note}`.trimEnd(),
    disabled,
  }));
  return <SearchableSelect {...props} label={label} placeholder={placeholder} options={options} />;
}
