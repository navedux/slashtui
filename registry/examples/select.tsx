// slashtui select-demo 0.1.0 https://slashui.dev/docs/select
import {useExit} from '@slashtui/core';
import {Select, type SelectProps} from '../ui/select.js';

const templates = [
  {value: 'api', label: 'API', hint: 'Routes, a database and tests'},
  {value: 'worker', label: 'Background worker', hint: 'Runs jobs from a queue'},
  {value: 'site', label: 'Website', hint: 'Pages, images and a blog'},
  {value: 'cli', label: 'Command line tool', hint: 'Like this one'},
  {value: 'bot', label: 'Chat bot', hint: 'Coming in March', disabled: true},
];

export function SelectDemo({label = 'Template'}: Partial<SelectProps<string>>) {
  const exit = useExit();
  return (
    <Select
      label={label}
      options={templates}
      flag="--template"
      onSubmit={() => exit()} // it gets the value, like 'api'
      onCancel={() => exit(1)}
    />
  );
}
