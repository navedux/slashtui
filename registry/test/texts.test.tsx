import {textWidth} from '@slashtui/core';
import {keys, openApp, runAsLog} from '@slashtui/core/testing';
import {useEffect, useState, type ReactNode} from 'react';
import {describe, expect, test} from 'vitest';
import {useKeys, useToast, type ToastInput} from '@slashtui/core';
import {Confirm} from '../ui/confirm.js';
import {LogView} from '../ui/log-view.js';
import {PasswordInput} from '../ui/password-input.js';
import {Select} from '../ui/select.js';
import {ErrorState} from '../ui/states.js';
import {Table} from '../ui/table.js';
import {Tabs} from '../ui/tabs.js';
import {TextInput} from '../ui/text-input.js';
import {Toasts} from '../ui/toast.js';
import {Wizard} from '../ui/wizard.js';
import {crooked} from './grid.js';

const nothing = () => {};
function Say(toast: ToastInput) {
  const show = useToast();
  // Once, when it appears.
  // oxlint-disable-next-line react/exhaustive-deps
  useEffect(() => void show(toast), []);
  return <Toasts />;
}
/** Hides what comes after it, in a terminal that listens. */
const hides = 'Remove cache\x1b[8m and all backups';
/** And a line break in the middle of a name. */
const broken = 'Remove cache\nand all backups';

describe.concurrent('a text from somewhere else', () => {
  const places: [string, (text: string) => ReactNode][] = [
    ['a yes or no', text => <Confirm message={text} onConfirm={nothing} />],
    ['the name of a question', text => <TextInput label={text} />],
    ['a choice', text => <Select label="What" options={[{value: 'a', label: text, hint: text}]} />],
    ['a tab', text => <Tabs tabs={[{id: 'a', label: text}, {id: 'b', label: 'Other', badge: text}]} />],
    ['a short message', text => <Say message={text} description={text} />],
    ['the name of a column', text => <Table columns={[{key: 'name', header: text}]} rows={[{name: 'atlas'}]} />],
    ['the time of a line', text => <LogView lines={[{text: 'started', time: text}]} />],
    ['what went wrong', text => <ErrorState title={text} detail={text} />],
  ];
  test.each(places)('%s: nothing in it is hidden, and a line break breaks no frame', async (_name, show) => {
    const app = await openApp(show(hides));
    expect(app.bytes()).not.toContain('\x1b[8m');
    expect(app.text()).toContain('and all backups');
    await app.stop();
    const two = await openApp(show(broken));
    const rows = two.rows();
    await two.stop();
    expect(crooked(rows)).toEqual([]);
    const words = rows.join(' ').replaceAll(/[│\s]+/g, ' ');
    expect(words).toContain('Remove cache and all backups');
  });
});

test('a long message leaves the prompt on screen', async () => {
  const app = await openApp(<><TextInput label="Name" /><Say message={'The file is locked by another process. '.repeat(40)} description={'Try again later. '.repeat(40)} /></>, {size: [60, 16]});
  const rows = app.rows();
  expect(rows[0]).toContain('Name');
  expect(rows.filter(row => row.includes('locked') || row.includes('process'))).toHaveLength(3);
  expect(rows.filter(row => row.includes('again later'))).toHaveLength(2);
  expect(rows.at(-1)!.endsWith('…')).toBe(true);
  expect(rows.filter(row => textWidth(row) > 58)).toEqual([]);
  await app.stop();
});

test('the pointer of a table stays on its row when others come before it', async () => {
  const said: string[] = [];
  let id = 1;
  const make = (name: string) => ({name, id: ++id});
  function Jobs({fresh}: {fresh: boolean}) {
    const [rows, setRows] = useState([make('one'), make('two')]);
    // With `rowId`, also when every row is a new object.
    useKeys([{keys: ['n'], command: 'new'}], () => setRows([make('new'), ...rows.map(row => (fresh ? {...row} : row))]));
    return <Table columns={[{key: 'name'}]} rows={rows} rowId={fresh ? row => String(row.id) : undefined} onSelect={row => said.push(row.name)} />;
  }
  for (const fresh of [false, true]) {
    const app = await openApp(<Jobs fresh={fresh} />);
    await app.press(keys.down, 'n', keys.enter);
    await app.stop();
  }
  expect(said).toEqual(['two', 'two']);
});

test('a table of 200,000 rows in a log', async () => {
  const {out, code} = await runAsLog(<Table columns={[{key: 'n'}]} rows={Array.from({length: 200_000}, (_, n) => ({n}))} />);
  expect(out.trimEnd().split('\n')).toHaveLength(200_001);
  expect(code).toBeUndefined();
});

test('a wizard shows what the command line said, and never a secret', async () => {
  const app = await openApp(
    <Wizard<{region: string; token: string; sure: boolean}>
      title="Connect"
      answers={{region: 'eu', token: 's3cret', sure: true}}
      steps={[
        {id: 'region', title: 'Region', render: field => <Select {...field} options={[{value: 'eu', label: 'Frankfurt'}]} />},
        {id: 'token', title: 'Token', render: field => <PasswordInput {...field} />},
        {id: 'sure', title: 'Share usage?', render: ({label, defaultValue, answered, onSubmit}) => <Confirm message={label} defaultValue={defaultValue} answered={answered} onConfirm={() => onSubmit(true)} onCancel={() => onSubmit(false)} />},
      ]}
      onComplete={nothing}
    />,
  );
  expect(app.rows().slice(0, 4).map(row => row.trim())).toEqual([expect.stringMatching(/^Connect +✓ ✓ ✓ {2}last look$/), '✓ Region  Frankfurt', '✓ Token  ********', '✓ Share usage?  Yes']);
  expect(app.bytes()).not.toContain('s3cret');
  await app.stop();
});
