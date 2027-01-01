import {Stage, textWidth, type Step} from '@slashtui/core';
import {openApp, runAsLog} from '@slashtui/core/testing';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import type {ComponentType} from 'react';
import {describe, expect, test} from 'vitest';
import {plays} from '../examples/plays.js';

process.setMaxListeners(0);

const folder = join(import.meta.dirname, '../examples');
const parts = (JSON.parse(readFileSync(join(folder, '../ui/registry.json'), 'utf8')) as {items: {name: string; title: string}[]}).items;
const demos = await Promise.all(
  parts
    .filter(({name}) => existsSync(join(folder, `${name}.tsx`)))
    .map(async ({name, title}) => {
      const module = (await import(join(folder, `${name}.tsx`))) as Record<string, ComponentType>;
      return {name, Demo: module[`${title}Demo`]!, source: readFileSync(join(folder, `${name}.tsx`), 'utf8')};
    }),
);

/** What is on screen when a play is over. Without a play, what is there at once. */
const ends: Record<string, string> = {
  'prompt-box': 'Nothing to review yet',
  transcript: 'stop after one retry',
  'streaming-turn': 'charge(cart, tries - 1)',
  'tool-call-tree': '20 of 20 passed',
  'diff-approval': 'approved',
  'permission-card': '20 of 20 passed',
  'plan-list': '✓ Run the test twenty times',
  'agent-run': 'Review',
  'agent-health': 'Billing',
  'context-meter': 'of 200k tokens',
  'thinking-indicator': 'esc to stop',
  'token-status-bar': '/ commands',
  'text-input': 'Next: cd atlas-api',
  'password-input': 'Access token ********',
  confirm: 'Deleted pay/charge-twice',
  select: 'Template Command line tool',
  'multi-select': '✓ Checks before every deploy Types, Lint',
  'searchable-select': 'Branch pay/refunds',
  wizard: 'Next: cd atlas-api',
  'model-selector': 'Model Atlas 2 mini',
  'diff-view': 'tries - 1',
  table: 'https://receipts.example.com',
  'key-value-list': 'Frankfurt',
  'log-view': 'Following',
  tree: 'src/pay/charge.ts',
  'usage-chart': 'tokens today',
  'activity-lanes': 'Models',
  'activity-map': 'This year',
  'before-after': 'After',
  'dot-histogram': 'seats used',
  loader: 'Thinking',
  'update-card': 'atlas 1.4.0 is running',
  'dot-title': '⣿',
  'command-palette': 'The tests are running',
  tabs: 'Nothing is closed yet',
  'split-pane': '14',
  toast: 'pay/refunds is back',
  'app-shell': 'worker',
  box: 'Deployed',
  stack: 'atlas-api',
  text: 'success',
  divider: 'Today',
  badge: 'live',
  spinner: '3 files changed',
  progress: '100%',
  'key-hints': 'Watching src',
  'help-overlay': 'close',
  'card-frame': 'Trying again',
  choices: 'Saved for later',
  field: 'https://northwind.example.com',
  'option-rows': 'Go back to 4.2.0',
  states: 'No services yet',
  'chart-title': '█ █ █', // a title needs something under it
};

test('every part has an example, and every example is of a part', () => {
  const files = readdirSync(folder).filter(file => file.endsWith('.tsx')).map(file => file.slice(0, -4));
  expect(files.toSorted()).toEqual(parts.map(({name}) => name).toSorted());
  expect(Object.keys(ends).toSorted()).toEqual(files.toSorted());
  expect(Object.keys(plays).filter(name => !files.includes(name))).toEqual(['agent-turn', 'deploy']); // these are their own examples
});

describe.each(demos)('$name', ({name, Demo, source}) => {
  test('is short, has its name on it, and is made of core, React and the parts', () => {
    expect(Demo, 'a component with the name of the part').toBeTypeOf('function');
    expect(source.split('\n').length).toBeLessThanOrEqual(41); // 40, and the line break at the end
    expect(source.split('\n')[0]).toMatch(new RegExp(`^// slashui ${name}-demo \\d+\\.\\d+\\.\\d+ https://slashui\\.dev/docs/${name}$`));
    const from = Array.from(source.matchAll(/from '([^']+)'/g), ([, path]) => path!);
    expect(from.filter(path => !['@slashtui/core', 'react'].includes(path) && !/^\.\.\/ui\/[a-z-]+\.js$/.test(path))).toEqual([]);
    expect(from).toContain(`../ui/${name}.js`);
    expect(source).not.toMatch(/^(renderApp|await print)\(/m); // the registry adds how it starts
  });
});

const lengthOf = (play: readonly Step[]) => play.reduce<number>((sum, step) => sum + (typeof step === 'number' ? step : step.startsWith(':') ? 120 : 55 * step.length), 0);
const flat = (text: string) => text.replaceAll(/[│|\s]+/g, ' ');

describe.concurrent.each([48, 80])('in a window of %i columns', columns => {
  test.each(demos)('$name plays to its end', async ({name, Demo}) => {
    const play = plays[name] ?? [];
    const app = await openApp(<Stage play={play}><Demo /></Stage>, {size: [columns, 24]});
    const wide = new Set<string>();
    const began = performance.now();
    const took = () => performance.now() - began;
    let isThere = false;
    while (!isThere && took() < 45_000) { // GitHub's machines can be much slower than ours
      const text = app.text();
      for (const row of text.split('\n')) if (textWidth(row) > columns - 2) wide.add(row);
      isThere = took() >= lengthOf(play) && flat(text).includes(ends[name]!);
      if (!isThere) await app.press(80);
    }
    const last = app.text();
    await app.stop();
    expect(flat(last)).toContain(ends[name]);
    expect([...wide]).toEqual([]);
    expect(last).not.toMatch(/ERROR|same key/);
  });
});

test.concurrent.each(demos)('$name: a log gets lines and no drawing', async ({Demo}) => {
  const {out, err} = await runAsLog(<Demo />, {ms: 1500});
  expect(out + err).not.toMatch(/[╭╮╰╯│❯]|\x1b/);
});
