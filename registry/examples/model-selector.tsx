// slashtui model-selector-demo 0.1.0 https://slashui.dev/docs/model-selector
import {useExit} from '@slashtui/core';
import {ModelSelector, type ModelSelectorProps, type Model} from '../ui/model-selector.js';

const models: Model[] = [
  {id: 'atlas-2', name: 'Atlas 2', provider: 'Northwind', contextSize: 1_000_000, note: 'best answers'},
  {id: 'atlas-2-mini', name: 'Atlas 2 mini', provider: 'Northwind', contextSize: 200_000, note: 'fastest'},
  {id: 'quill', name: 'Quill', provider: 'Contoso', contextSize: 128_000},
  {id: 'local', name: 'On this computer', provider: 'Ollama', contextSize: 32_000, note: 'free'},
];

export function ModelSelectorDemo({label = 'Model'}: Partial<ModelSelectorProps>) {
  const exit = useExit();
  return (
    <ModelSelector
      label={label}
      models={models}
      defaultValue="atlas-2"
      flag="--model"
      onSubmit={() => exit()} // it gets the id, like 'atlas-2-mini'
      onCancel={() => exit(1)}
    />
  );
}
