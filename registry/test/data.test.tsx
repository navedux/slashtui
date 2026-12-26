import {print, textWidth, useKeys} from '@slashtui/core';
import {keys, openApp, runAsLog, type OpenOptions} from '@slashtui/core/testing';
import {useState, type ReactNode} from 'react';
import {describe, expect, test} from 'vitest';
import {KeyValueList} from '../ui/key-value-list.js';
import {LogView, type LogViewLine} from '../ui/log-view.js';
import {ErrorState} from '../ui/states.js';
import {Table, type Column} from '../ui/table.js';
import {Tree} from '../ui/tree.js';

process.setMaxListeners(0);

interface Service {
  name: string;
  region: string;
  requests: number;
}
const services: Service[] = [
  {name: 'atlas-api', region: 'Frankfurt', requests: 1_284_030},
  {name: 'receipts-with-a-very-long-name', region: 'Virginia', requests: 14},
];
const columns: Column<Service>[] = [{key: 'name', header: 'Service', minWidth: 20}, {key: 'region', header: 'Region', priority: 9}, {key: 'requests', header: 'Requests'}];
const many = Array.from({length: 60}, (_, i) => ({name: `service-${i + 1}`, region: 'Tokyo', requests: i}));

async function rowsOf(app: ReactNode, options?: OpenOptions) {
  const opened = await openApp(app, options);
  const rows = opened.rows().map(row => row.trimEnd()).filter(Boolean);
  await opened.stop();
  return rows;
}

describe.concurrent('data', () => {
  test('the least important column goes first, and a number is never cut', async () => {
    expect(await rowsOf(<Table columns={columns} rows={services} />, {size: [42, 12]})).toEqual([
      '  Service                     Requests',
      '  atlas-api                    1284030',
      '  receipts-with-a-very-long…        14',
      '  1 more column in a wider window',
    ]);
  });

  test('columns line up when a cell has wide characters', async () => {
    const rows = await rowsOf(<Table columns={[{key: 'name', header: 'Name'}, {key: 'count', header: 'Count'}]} rows={[{name: '日本語', count: 1}, {name: 'plain', count: 22}]} />);
    expect(new Set(rows.map(textWidth))).toEqual(new Set([textWidth(rows[0]!)]));
  });

  test('a long table with a pointer keeps its height, and one without shows every row', async () => {
    const app = await openApp(<Table columns={columns} rows={many} onSelect={() => {}} visibleCount={8} />);
    const heights = new Set<number>();
    for (const key of [keys.down, keys.pageDown, keys.end, keys.home]) {
      heights.add(app.rows().filter(row => row.trim()).length);
      await app.press(key);
    }
    expect(heights).toEqual(new Set([9]));
    await app.stop();
    const page = await openApp(<print.Page><Table columns={columns} rows={many} /></print.Page>, {size: [80, 12]});
    await page.settle();
    expect(page.ended()).toBe(true);
    for (const {name} of many) expect(page.text()).toContain(name);
    await page.stop();
  });

  test('two nodes with the same id are two rows, and no warning lands on the screen', async () => {
    const app = await openApp(<Tree nodes={[{id: 'a', label: 'index.ts'}, {id: 'a', label: 'index.css'}]} />);
    expect(app.rows().map(row => row.trim())).toEqual(['index.ts', 'index.css']);
    await app.stop();
  });

  test('text from outside cannot move the terminal', async () => {
    const bad = '\x1b[2Jgone\nrow \x1b]0;title\x07';
    const app = await openApp(<><Table columns={[{key: 'name', header: 'Name'}]} rows={[{name: bad}]} /><KeyValueList items={[{key: bad, value: bad}]} /><LogView lines={[{text: bad}]} /><Tree nodes={[{id: '1', label: bad}]} /></>);
    expect(app.bytes()).not.toMatch(/\x1b\[2J|title\x07/);
    await app.stop();
  });

  test('a log that grows stays at its end, until someone looks back', async () => {
    function Growing() {
      const [lines, setLines] = useState<LogViewLine[]>(() => Array.from({length: 10}, (_, i) => ({text: `line ${i + 1}`})));
      useKeys([{keys: ['n'], command: 'more'}], () => setLines(before => [...before, {text: `line ${before.length + 1}`}]));
      return <LogView lines={lines} height={4} follow />;
    }
    const app = await openApp(<Growing />);
    await app.press('n');
    expect(app.text()).toContain('line 11');
    await app.press(keys.up, 'n');
    expect(app.text()).not.toContain('line 11');
    expect(app.text()).toContain('7 to 10 of 12');
    await app.press('f');
    expect(app.text()).toContain('line 12');
    await app.stop();
  });

  test('a value stands below its key when there is no room next to it', async () => {
    expect(await rowsOf(<KeyValueList items={[{key: 'Changed in this version', value: 'A failed payment is tried again only once'}]} />, {size: [40, 10]})).toEqual(['  Changed in this version', '  A failed payment is tried again', '  only once']);
  });
});

// One after the other: a process has one exit code.
describe('data in a log', () => {
  test('gets every row and column on stdout, also what a narrow window would hide', async () => {
    const {out, err} = await runAsLog(<Table columns={columns} rows={services} onSelect={() => {}} />);
    expect(err).toBe('');
    expect(out).toBe('Service                         Region     Requests\natlas-api                       Frankfurt   1284030\nreceipts-with-a-very-long-name  Virginia         14\n');
  });

  test('an empty table leaves stdout empty, so another program can count its lines', async () => {
    expect(await runAsLog(<Table columns={columns} rows={[]} emptyMessage="No services yet" />)).toMatchObject({out: '', err: 'No services yet\n'});
  });

  test('something that did not work is said on stderr', async () => {
    expect(await runAsLog(<ErrorState title="Couldn't load the services" detail="The network is down" />)).toMatchObject({out: '', err: "[error] Couldn't load the services: The network is down\n"});
  });
});
