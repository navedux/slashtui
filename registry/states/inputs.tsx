import {useHints} from '@slashtui/core';
import {keys} from '@slashtui/core/testing';
import {Confirm} from '../ui/confirm.js';
import {ModelSelector, type Model} from '../ui/model-selector.js';
import {MultiSelect} from '../ui/multi-select.js';
import {PasswordInput} from '../ui/password-input.js';
import {SearchableSelect} from '../ui/searchable-select.js';
import {Select} from '../ui/select.js';
import {TextInput} from '../ui/text-input.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {Wizard, type WizardProps} from '../ui/wizard.js';
import {hard, noop, type States} from './kit.js';

const templates = [
  {value: 'api', label: 'API', hint: 'Routes, a database and tests'},
  {value: 'worker', label: 'Background worker', hint: 'Runs jobs from a queue'},
  {value: 'site', label: 'Website', hint: 'Pages, images and a blog'},
  {value: 'cli', label: 'Command line tool', hint: 'What you are looking at'},
  {value: 'bot', label: 'Chat bot', hint: 'Coming in March', disabled: true},
  {value: 'cron', label: 'Scheduled job', hint: 'Once an hour, or once a year'},
  {value: 'gateway', label: 'Gateway', hint: 'In front of everything else'},
  {value: 'empty', label: 'Nothing', hint: 'An empty folder'},
];
const checks = ['Types', 'Lint', 'Unit tests', 'Browser tests', 'Licences'].map(label => ({value: label.toLowerCase(), label}));
const branches = ['main', 'pay/charge-twice', 'pay/refunds', 'docs/first-steps', 'fix/empty-cart', 'fix/pay-button', 'try/new-queue', 'release/4.2', 'release/4.1'].map((label, i) => ({
  value: label,
  label,
  hint: ['now', '2 hours ago', 'yesterday', '3 days ago', 'last week'][i % 5]!,
}));
const models: Model[] = [
  {id: 'atlas-2', name: 'Atlas 2', provider: 'Northwind', contextSize: 1_000_000, note: 'best answers'},
  {id: 'atlas-2-mini', name: 'Atlas 2 mini', provider: 'Northwind', contextSize: 200_000, note: 'fastest'},
  {id: 'quill', name: 'Quill', provider: 'Contoso', contextSize: 128_000},
  {id: 'local', name: 'On this computer', provider: 'Ollama', contextSize: 32_000, note: 'free'},
];
const slug = (text: string) => (/^[a-z][a-z0-9-]*$/.test(text) ? undefined : 'Small letters, numbers and dashes only');

function Status() {
  return <TokenStatusBar hints={useHints()} />;
}
interface Project {
  name: string;
  template: string;
  checks: string[];
  token: string;
}
const steps: WizardProps<Project>['steps'] = [
  {id: 'name', title: 'Project name', flag: '--name', validate: slug, render: field => <TextInput {...field} placeholder="my-app" hint="Also the name of the folder" />},
  {id: 'template', title: 'Template', flag: '--template', render: field => <Select {...field} options={templates} />},
  {id: 'checks', title: 'Checks before every deploy', optional: true, render: field => <MultiSelect {...field} options={checks} />},
  {id: 'token', title: 'Access token', flag: '--token', render: field => <PasswordInput {...field} hint="From your account page" />},
];
const wizard = <Wizard<Project> title="New project" steps={steps} onComplete={noop} onCancel={noop} />;
const {enter, down, right} = keys;

export const states: States = {
  empty: {part: 'text-input', app: <><TextInput label="Project name" placeholder="my-app" hint="Also the name of the folder" onSubmit={noop} onCancel={noop} /><Status /></>},
  'wrong, and what comes after it': {part: 'text-input', app: (
    <>
      <TextInput label="Region" defaultValue="Frankfurt" onSubmit={noop} />
      <TextInput label="Project name" validate={slug} onSubmit={noop} />
      <TextInput label="Folder" defaultValue="~/work" />
      <TextInput label="Team" defaultValue="Payments" disabled />
      <Status />
    </>
  ), press: [enter, 'My App', 150, enter], keeps: ['Small letters', 'Folder ~/work'], spoken: ['Region: Frankfurt', 'error: Small letters']},
  'several lines': {part: 'text-input', app: <><TextInput label="What changed?" multiline onSubmit={noop} /><Status /></>, press: ['A failed payment is tried again only once,', keys.ctrl('j'), 'so nobody pays twice.']},
  'a long question': {part: 'text-input', foreign: true, app: <TextInput label={`What should we call the folder that ${hard} and everything else goes into from now on, on every computer you use?`} defaultValue={hard} />},
  'being typed': {part: 'password-input', app: <><PasswordInput label="Access token" revealToggle hint="From your account page" onSubmit={noop} /><Status /></>, press: ['atl_4f9c2']},
  'already sent': {part: 'password-input', app: <><PasswordInput label="Access token" onSubmit={noop} /><TextInput label="Project name" placeholder="my-app" onSubmit={noop} /></>, press: ['atl_4f9c2', enter], keeps: ['Access token ********'], spoken: ['Access token: hidden', 'Project name']},
  'yes or no': {part: 'confirm', app: <><Confirm message="Install packages now?" onConfirm={noop} /><Status /></>},
  'something that can hurt': {part: 'confirm', app: <><Confirm message="Delete atlas-api and its database?" danger yes="Delete" no="Keep it" flag="--force" onConfirm={noop} /><Status /></>, keeps: ['❯ Keep it']},
  'a long yes or no': {part: 'confirm', app: <Confirm message="This branch is 14 commits behind main, and three of them change the same files as yours. Go on without them?" defaultValue={false} onConfirm={noop} />},
  'yes or no, answered': {part: 'confirm', app: <><Confirm message="Install packages now?" defaultValue onConfirm={noop} /><Select label="Template" options={templates.slice(0, 3)} /></>, press: [350, enter]},
  'a list': {part: 'select', app: <><Select label="Template" options={templates} defaultValue="worker" onSubmit={noop} onCancel={noop} /><Status /></>, press: [down, down, down]},
  'nothing to choose': {part: 'select', app: <Select label="Region" options={[]} emptyMessage="No region is open to you yet" onCancel={noop} />},
  'in other scripts': {part: 'select', foreign: true, app: <Select label={hard} options={[{value: 'a', label: hard, hint: hard}, {value: 'b', label: 'Plain', hint: hard}]} />},
  'some of a list': {part: 'multi-select', app: <><MultiSelect label="Checks before every deploy" options={checks} defaultValue={['types', 'lint']} max={3} onSubmit={noop} /><Status /></>, press: [down, down, ' ', down, ' '], keeps: ['At most 3. Untick one first', 'Checks before every deploy']},
  'searching': {part: 'searchable-select', app: <><SearchableSelect label="Branch" options={branches} onSubmit={noop} onCancel={noop} /><Status /></>, press: ['pay'], keeps: ['3 of 9']},
  'a long list': {part: 'searchable-select', app: <SearchableSelect label="Branch" options={branches} onSubmit={noop} />},
  'no result': {part: 'searchable-select', app: <SearchableSelect label="Branch" options={branches} onSubmit={noop} />, press: ['refunds2'], keeps: ['Nothing matches "refunds2"']},
  'still loading': {part: 'searchable-select', app: <SearchableSelect label="Branch" options={[]} loading />},
  'the first question': {part: 'wizard', app: <>{wizard}<Status /></>},
  'the third question': {part: 'wizard', app: <>{wizard}<Status /></>, press: ['atlas-api', enter, 150, down, enter, 150, ' ', down, ' '], keeps: ['Project name atlas-api', 'Step 3 of 4'], spoken: ['Project name: atlas-api', 'New project, step 3 of 4']},
  'the last look': {part: 'wizard', app: <>{wizard}<Status /></>, press: ['atlas-api', enter, 150, enter, keys.tab, 'atl_4f9c2', enter], keeps: ['Access token ********', '❯ Yes'], spoken: ['Access token: hidden', '❯ Yes']},
  'the wizard stops in a log': {part: 'wizard', app: <Wizard<Project> steps={steps} answers={{name: 'atlas-api', template: 'api'}} onComplete={noop} />},
  models: {part: 'model-selector', app: <><ModelSelector models={models} onSubmit={noop} /><Status /></>, press: [right, down]},
};
