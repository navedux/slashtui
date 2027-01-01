import {keys, openApp, runAsLog, type OpenOptions} from '@slashtui/core/testing';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {Confirm} from '../ui/confirm.js';
import {ModelSelector} from '../ui/model-selector.js';
import {PasswordInput} from '../ui/password-input.js';
import {Select} from '../ui/select.js';
import {TextInput} from '../ui/text-input.js';
import {Wizard} from '../ui/wizard.js';
import {pointed} from './pointed.js';

process.setMaxListeners(0);

const {enter, down, esc, ctrl} = keys;
/** A question answers no key in its first moment, nor one that's held down. */
const calm = 750;
const secret = 'atl_Zebra-4f9c2';
interface Login {
  name: string;
  token: string;
}
const login = (say: (line: string) => void, answers?: Partial<Login>) => (
  <Wizard<Login>
    title="Sign in"
    answers={answers}
    steps={[
      {id: 'name', title: 'Name', render: field => <TextInput {...field} />},
      {id: 'token', title: 'Token', flag: '--token', render: field => <PasswordInput {...field} />},
    ]}
    onComplete={all => say(JSON.stringify(all))}
  />
);

describe.concurrent('inputs', () => {
  test('a secret in a wizard never reaches the terminal, also when someone goes back to it', async () => {
    const said: string[] = [];
    const app = await openApp(login(line => said.push(line)));
    await app.press('naved', enter, ...secret, enter, calm, esc, 60);
    expect(app.text()).toContain(`❯ ${'•'.repeat(secret.length)}`);
    await app.press(ctrl('r'), enter, calm, enter);
    expect(said).toEqual([JSON.stringify({name: 'naved', token: secret})]);
    for (let from = 0; from + 4 <= secret.length; from++) expect(app.bytes()).not.toContain(secret.slice(from, from + 4));
    await app.stop();
  });

  test('questions that follow each other appear below the answers', async () => {
    function Setup() {
      const [name, setName] = useState<string>();
      return (
        <>
          <TextInput label="Name" onSubmit={setName} />
          {name && <Select label="Region" options={[{value: 'eu', label: 'Frankfurt'}, {value: 'us', label: 'Virginia'}]} />}
        </>
      );
    }
    const app = await openApp(<Setup />);
    await app.press('atlas', enter, down);
    expect(app.rows().slice(0, 4).map(row => row.trimEnd())).toEqual(['✓ Name  atlas', '  Region', expect.stringContaining('  Frankfurt'), expect.stringContaining('❯ Virginia')]);
    await app.stop();
  });

  describe('a wizard', () => {
    const wizard = (...names: string[]) => (
      <Wizard<Record<string, string>> title="New project" steps={names.map(name => ({id: name, title: name, render: field => <TextInput {...field} />}))} onComplete={() => {}} />
    );
    const top = (app: Awaited<ReturnType<typeof openApp>>, rows: number) => app.screen().slice(0, rows).map(row => row.trimEnd());

    test('has a mark for every step, and room around the question', async () => {
      const app = await openApp(wizard('Name', 'Team', 'Region'), {size: [60, 24]});
      expect(top(app, 4)).toEqual([`  New project${' '.repeat(30)}■ □ □  1 of 3`, '', '  Name', '  ❯']);
      await app.press('atlas', enter, 60);
      expect(top(app, 6)).toEqual([`  New project${' '.repeat(30)}✓ ■ □  2 of 3`, '', '✓ Name  atlas', '', '  Team', '  ❯']);
      await app.press('pay', enter, 60, 'eu', enter, 60);
      expect(top(app, 7)).toEqual([`  New project${' '.repeat(27)}✓ ✓ ✓  last look`, '', '✓ Name  atlas', '✓ Team  pay', '✓ Region  eu', '', '  Is this right?']);
      await app.stop();
    });

    test('a low window has no empty rows, and neither has a compact app', async () => {
      for (const options of [{size: [60, 19]}, {size: [60, 24], density: 'compact'}] as OpenOptions[]) {
        const app = await openApp(wizard('Name', 'Team'), options);
        await app.press('atlas', enter, 60);
        expect(top(app, 3)).toEqual([expect.stringContaining('✓ ■  2 of 2'), '✓ Name  atlas', '  Team']);
        await app.stop();
      }
    });

    test('says it in words in plain characters, and where the marks take too much room', async () => {
      const ascii = await openApp(wizard('Name', 'Team'), {size: [60, 24], ascii: true});
      expect(top(ascii, 1)).toEqual([`  New project${' '.repeat(32)}Step 1 of 2`]);
      await ascii.stop();
      const long = await openApp(wizard(...'abcdefghijkl'), {size: [60, 24]});
      expect(top(long, 1)).toEqual([`  New project${' '.repeat(31)}Step 1 of 12`]);
      await long.stop();
    });
  });

  test('a long question gets shorter before a short answer does', async () => {
    const app = await openApp(<Confirm message="Delete the branch pay/charge-twice and all it has?" defaultValue={false} no="Keep it" answered onConfirm={() => {}} />, {size: [48, 24]});
    expect(app.rows()[0]!.trimEnd()).toBe('✓ Delete the branch pay/charge-twi…  Keep it');
    await app.stop();
  });

  test('a yes that can hurt needs more than one key', async () => {
    const said: string[] = [];
    const app = await openApp(<Confirm message="Delete it?" danger yes="Delete" onConfirm={() => said.push('deleted')} onCancel={() => said.push('kept')} />);
    await app.press(400, 'y');
    expect(said).toEqual([]);
    expect(pointed(app)).toContain('❯ Delete');
    await app.press(enter);
    expect(said).toEqual(['deleted']);
    expect(app.rows()[0]).toBe('✓ Delete it?  Delete');
    await app.stop();
  });

  test('a model is found by its name, its maker or its note', async () => {
    const said: string[] = [];
    const models = [{id: 'a', name: 'Atlas', provider: 'Northwind', note: 'slow'}, {id: 'q', name: 'Quill', provider: 'Contoso', note: 'fastest'}];
    const app = await openApp(<><ModelSelector models={models} onSubmit={id => said.push(id)} /><ModelSelector label="Second" models={models} onSubmit={id => said.push(id)} /></>);
    await app.press('fast', enter, 'north', enter);
    expect(said).toEqual(['q', 'a']);
    await app.stop();
  });
});

// One after the other: a process has one exit code.
describe('inputs in a log', () => {
  test('a wizard with all its answers, and a secret that stays one', async () => {
    const said: string[] = [];
    const {out, err, code} = await runAsLog(login(line => said.push(line), {name: 'naved', token: secret}));
    expect({out, err, code}).toEqual({out: '', err: 'Name: naved\nToken: ********\n', code: undefined});
    expect(said).toHaveLength(1);
  });

  test('a yes that can hurt is never taken for granted', async () => {
    const said: string[] = [];
    const {err, code} = await runAsLog(<Confirm message="Delete it?" danger defaultValue flag="--force" onConfirm={() => said.push('deleted')} />);
    expect(err).toBe('Delete it?\n[waiting] Needs a decision. Run this in a terminal, or pass --force.\n');
    expect({code, said}).toEqual({code: 1, said: []});
  });

  test('a yes or no with an answer takes one line', async () => {
    const said: string[] = [];
    const {err, code} = await runAsLog(<Confirm message="Install packages?" defaultValue onConfirm={() => said.push('yes')} />);
    expect({err, code, said}).toEqual({err: 'Install packages? Yes\n', code: undefined, said: ['yes']});
  });
});
