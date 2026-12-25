import {keys, openApp, type OpenOptions} from '@slashtui/core/testing';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {stripVTControlCharacters} from 'node:util';
import type {ReactNode} from 'react';
import {describe, expect, test} from 'vitest';
import {DiffApproval} from '../ui/diff-approval.js';
import {HelpOverlay} from '../ui/help-overlay.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PromptBox} from '../ui/prompt-box.js';
import {Transcript} from '../ui/transcript.js';
import {after, before, noop} from '../states/kit.js';

process.setMaxListeners(0);

type Say = (line: string) => void;
interface Check {
  press: (string | number)[];
  /** What the app hears. */
  says?: string[];
  /** What is on screen then, and what isn't. */
  shows?: string;
  hides?: string;
  leaves?: boolean;
  /** Another app than the part's usual one. */
  app?: (say: Say) => ReactNode;
  options?: OpenOptions;
}
interface Part {
  app: (say: Say) => ReactNode;
  options?: OpenOptions;
  checks: Record<string, Check>;
}

const {ctrl, enter, esc, tab, up, down, left, right, pageUp, pageDown} = keys;
/** A question answers no key in its first 300 ms. */
const ready = 350;
/** The same key again could be one that's held down, up to 700 ms. */
const again = 750;

const prompt = (say: Say, more = {}) => (
  <PromptBox
    placeholder="Nothing here yet"
    commands={[{id: 'review', label: 'Review'}, {id: 'resume', label: 'Resume'}]}
    mentions={query => ['charge.ts', 'refund.ts'].filter(file => file.includes(query)).map(file => ({id: file, label: file}))}
    history={['An earlier one']}
    modes={[{id: 'ask', label: 'ask first'}, {id: 'auto', label: 'all by itself'}]}
    onSubmit={({text}) => say(`sent:${text}`)}
    onInterrupt={() => say('stopped')}
    {...more}
  />
);
const long = Array.from({length: 40}, (_, i) => `echo line ${i}`).join('\n');
const command = (say: Say, action = 'pnpm test') => <PermissionCard title="Run this command?" action={action} onDecision={answer => say(answer)} />;
const edit = (say: Say, text = after) => <DiffApproval filename="charge.ts" before={before} after={text} onDecision={answer => say(answer)} />;
const longEdit = (say: Say) => edit(say, `${long}\n`);

/** Both cards take the same keys. `top` is the first line of the long one. */
const card = (yes: string, no: string, short: Part['app'], tall: Part['app'], top: string): Record<string, Check> => ({
  left: {press: [ready, right, left, enter], says: [yes]},
  right: {press: [ready, right, enter, again, enter], says: [no]},
  enter: {press: [ready, enter], says: [yes]},
  esc: {press: [ready, esc, 60], says: [no]},
  y: {press: [ready, 'y'], says: [yes]},
  n: {press: [ready, 'n', ready, enter], says: [no]},
  down: {app: tall, press: [ready, down, down], hides: top},
  up: {app: tall, press: [ready, down, down, up, up], shows: top},
  pagedown: {app: tall, press: [ready, pageDown], hides: top},
  pageup: {app: tall, press: [ready, pageDown, pageUp], shows: top},
  'ctrl+c': {app: say => <>{short(say)}{prompt(say, {busy: true})}</>, press: [ready + 200, ctrl('c')], says: ['stopped', no]},
});

const parts: Record<string, Part> = {
  'prompt-box': {
    app: prompt,
    checks: {
      enter: {press: ['fix it', enter], says: ['sent:fix it']},
      'ctrl+j': {press: ['one', ctrl('j'), 'two', enter], says: ['sent:one\ntwo']},
      'alt+enter': {press: ['one', keys.altEnter, 'two', enter], says: ['sent:one\ntwo']},
      'shift+enter': {press: ['one', '\x1b[13;2u', 'two', enter], says: ['sent:one\ntwo']},
      '/': {press: ['/'], shows: '/review'},
      '@': {press: ['see @'], shows: 'charge.ts'},
      up: {press: [up, enter], says: ['sent:An earlier one']},
      down: {press: ['/', down, enter], says: ['sent:/resume']},
      tab: {press: ['/rev', tab, 'now', enter], says: ['sent:/review now']},
      esc: {press: ['/rev', esc, 60, enter], says: ['sent:/rev']},
      'shift+tab': {press: [keys.shiftTab], shows: 'all by itself'},
      'alt+left': {press: ['one two', keys.altLeft, 'X', enter], says: ['sent:one Xtwo']},
      'alt+right': {press: ['one two', ctrl('a'), keys.altRight, 'X', enter], says: ['sent:oneX two']},
      'ctrl+a': {press: ['one', ctrl('a'), 'X', enter], says: ['sent:Xone']},
      home: {press: ['one', keys.home, 'X', enter], says: ['sent:Xone']},
      'ctrl+e': {press: ['one', ctrl('a'), ctrl('e'), 'X', enter], says: ['sent:oneX']},
      end: {press: ['one', ctrl('a'), keys.end, 'X', enter], says: ['sent:oneX']},
      'ctrl+w': {press: ['one two', ctrl('w'), enter], says: ['sent:one']},
      'alt+backspace': {press: ['one two', '\x1b\x7f', enter], says: ['sent:one']},
      'ctrl+u': {press: ['one two', ctrl('u')], shows: 'Nothing here yet'},
      'ctrl+c': {press: ['one two', ctrl('c')], shows: 'Nothing here yet'},
      'ctrl+d': {press: [ctrl('d'), 100], leaves: true},
    },
  },
  transcript: {
    app: () => <Transcript entries={[{id: '1', kind: 'assistant', text: 'An answer', status: 'done'}]} />,
    checks: {'ctrl+o': {press: [ctrl('o'), 100], says: ['pager: An answer']}},
  },
  'permission-card': {app: command, checks: card('once', 'deny', command, say => command(say, long), 'echo line 0')},
  'diff-approval': {app: edit, checks: card('approve', 'reject', edit, longEdit, 'import {post}')},
  'help-overlay': {
    app: () => <><PromptBox onSubmit={noop} /><HelpOverlay /></>,
    options: {size: [80, 10]},
    checks: {
      '?': {press: ['?'], shows: 'new line'},
      esc: {press: ['?', esc, 60], hides: 'new line'},
      q: {press: ['?', 'q'], hides: 'new line'},
      'ctrl+c': {press: ['?', ctrl('c')], hides: 'new line'},
      down: {press: ['?', down], hides: 'new line'},
      up: {press: ['?', down, up], shows: 'new line'},
      pagedown: {press: ['?', pageDown], hides: 'new line'},
      pageup: {press: ['?', pageDown, pageUp], shows: 'new line'},
      space: {press: ['?', ' '], hides: 'new line'},
    },
  },
};

interface Fact {
  name: string;
  meta?: {keys?: {keys: string[]; does: string}[]};
}
const facts = ['ui', 'blocks'].flatMap(folder => (JSON.parse(readFileSync(join(import.meta.dirname, '..', folder, 'registry.json'), 'utf8')) as {items: Fact[]}).items);

test('every key in registry.json has a check here, and every check is in registry.json', () => {
  const listed = facts.flatMap(({name, meta}) => (meta?.keys ?? []).flatMap(row => row.keys.map(key => `${name} ${key}`)));
  const checked = Object.entries(parts).flatMap(([name, {checks}]) => Object.keys(checks).map(key => `${name} ${key}`));
  expect(checked.toSorted()).toEqual(listed.toSorted());
});

const all = Object.entries(parts).flatMap(([part, {app, options, checks}]) => Object.entries(checks).map(([key, check]) => ({part, key, check: {app, options, ...check}})));

describe.concurrent('does what registry.json says', () => {
  test.concurrent.for(all)('$part: $key', async ({check}, {expect}) => {
    const said: string[] = [];
    const app = await openApp(check.app(line => said.push(line)), {pager: async text => void said.push(`pager: ${stripVTControlCharacters(text).trim()}`), ...check.options});
    await app.press(...check.press, 40);
    const text = app.text();
    if (check.says) expect(said).toEqual(check.says);
    if (check.shows) expect(text).toContain(check.shows);
    if (check.hides) expect(text).not.toContain(check.hides);
    if (check.leaves) expect(app.ended()).toBe(true);
    await app.stop();
  });
});
