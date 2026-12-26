// slashtui wizard-demo 0.1.0 https://slashui.dev/docs/wizard
import {useExit} from '@slashtui/core';
import {useState} from 'react';
import {MultiSelect} from '../ui/multi-select.js';
import {Select} from '../ui/select.js';
import {TextInput} from '../ui/text-input.js';
import {Text} from '../ui/text.js';
import {Wizard, type WizardProps} from '../ui/wizard.js';

interface Project {
  name: string;
  template: string;
  checks: string[];
}
const listOf = (...labels: string[]) => labels.map(label => ({value: label, label}));
const steps: WizardProps<Project>['steps'] = [
  {id: 'name', title: 'Project name', flag: '--name', render: field => <TextInput {...field} placeholder="my-app" />},
  {id: 'template', title: 'Template', flag: '--template', render: field => <Select {...field} options={listOf('API', 'Website', 'Command line tool')} />},
  {id: 'checks', title: 'Checks', optional: true, render: field => <MultiSelect {...field} options={listOf('Types', 'Lint', 'Unit tests')} />},
];

export function WizardDemo({title = 'New project'}: Partial<WizardProps<Project>>) {
  const exit = useExit();
  const [project, setProject] = useState<Project>();
  return (
    <>
      <Wizard<Project>
        title={title}
        steps={steps}
        answers={{}} // what the command line already said, so it isn't asked
        onComplete={answers => {
          setProject(answers);
          exit();
        }}
        onCancel={() => exit(1)}
      />
      {project && <Text tone="muted">{`  Next: cd ${project.name}`}</Text>}
    </>
  );
}
