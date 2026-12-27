import {keys, openApp, type OpenOptions} from '@slashtui/core/testing';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {stripVTControlCharacters} from 'node:util';
import type {ReactNode} from 'react';
import {describe, expect, test} from 'vitest';
import {AgentTurn} from '../blocks/agent-turn.js';
import {Deploy} from '../blocks/deploy.js';
import {CommandPalette} from '../ui/command-palette.js';
import {Confirm} from '../ui/confirm.js';
import {DiffApproval} from '../ui/diff-approval.js';
import {HelpOverlay} from '../ui/help-overlay.js';
import {LogView} from '../ui/log-view.js';
import {MultiSelect} from '../ui/multi-select.js';
import {PasswordInput} from '../ui/password-input.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PromptBox} from '../ui/prompt-box.js';
import {SearchableSelect} from '../ui/searchable-select.js';
import {Select} from '../ui/select.js';
import {SplitPane} from '../ui/split-pane.js';
import {Table} from '../ui/table.js';
import {Tabs} from '../ui/tabs.js';
import {TextInput} from '../ui/text-input.js';
import {Tree} from '../ui/tree.js';
import {UpdateCard} from '../ui/update-card.js';
import {Wizard} from '../ui/wizard.js';
import {Transcript} from '../ui/transcript.js';
import {after, before, noop} from '../states/kit.js';

process.setMaxListeners(0);

type Say = (line: string) => void;
interface Check {
  /** What has to be on screen before the first key. */
  after?: string;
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
const choose = (say: Say, name: string) => <Table columns={[{key: 'name'}]} rows={[{name}]} onSelect={row => say(row.name)} />;
const numbered = Array.from({length: 40}, (_, i) => `Line ${i + 1}`);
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

const text = (say: Say, more = {}) => <TextInput label="Name" onSubmit={value => say(`sent:${value}`)} onCancel={() => say('cancelled')} {...more} />;
const lines = (say: Say) => text(say, {multiline: true});
const twoFields = (say: Say) => <>{text(say)}<TextInput label="City" onSubmit={value => say(`city:${value}`)} /></>;
const secret = (say: Say) => <PasswordInput label="Token" revealToggle onSubmit={value => say(`sent:${value}`)} onCancel={() => say('cancelled')} />;
const yesNo = (say: Say) => <Confirm message="Go on?" onConfirm={() => say('yes')} onCancel={() => say('no')} />;
const numbers = Array.from({length: 12}, (_, i) => ({value: `v${i + 1}`, label: `Number ${i + 1}`}));
const list = {label: 'Number', options: numbers, visibleCount: 5};
const one = (say: Say) => <Select {...list} onSubmit={value => say(value)} onCancel={() => say('cancelled')} />;
const some = (say: Say) => <MultiSelect {...list} options={numbers.slice(0, 3)} onSubmit={value => say(value.join('+'))} onCancel={() => say('cancelled')} />;
const found = (say: Say) => <SearchableSelect {...list} onSubmit={value => say(value)} onCancel={() => say('cancelled')} />;
const questions = (say: Say) => (
  <Wizard<{name: string; city?: string}>
    steps={[
      {id: 'name', title: 'Name', render: field => <TextInput {...field} />},
      {id: 'city', title: 'City', optional: true, render: field => <TextInput {...field} />},
    ]}
    onComplete={answers => say(JSON.stringify(answers))}
  />
);

const session = (press: Check['press'], shows: string): Check => ({after: 'Approve', press: [ready, ...press], shows});

/** Only the last question is left. */
const sure = () => <Deploy pace={0} env="production" checks={['types']} />;

const parts: Record<string, Part> = {
  'agent-turn': {
    app: () => <AgentTurn request="Fix the payment test" pace={0} />,
    options: {size: [48, 30]},
    checks: {
      enter: session([enter], 'approved'),
      left: session([right, left, enter], 'approved'),
      right: session([right, enter], 'What should it do instead?'),
      up: session([down, up, enter], 'approved'),
      down: session([down, enter], 'What should it do instead?'),
      esc: session([esc], 'rejected'),
    },
  },
  deploy: {
    app: () => <Deploy pace={0} />,
    checks: {
      up: {after: 'Production', press: [ready, down, up, enter, again], shows: 'Environment  Staging'},
      down: {after: 'Production', press: [ready, down, enter, again], shows: 'Environment  Production'},
      space: {app: () => <Deploy pace={0} env="staging" />, after: 'Browser tests', press: [ready, ' ', enter, again], shows: 'Checks  Lint, Unit tests'},
      left: {app: sure, after: 'Not now', press: [ready, left, enter, again], shows: 'https://atlas.example.com'},
      right: {app: sure, after: 'Not now', press: [ready, left, right, enter, again], shows: 'Nothing was deployed'},
      enter: {after: 'Production', press: [ready, enter, again, enter, again], shows: 'https://staging.atlas.example.com'},
      esc: {after: 'Production', press: [ready, esc, again], shows: 'Nothing was deployed'},
    },
  },
  'text-input': {
    app: text,
    checks: {
      enter: {press: ['atlas', enter], says: ['sent:atlas']},
      esc: {press: ['at', esc, 60], says: ['cancelled']},
      'ctrl+j': {app: lines, press: ['one', ctrl('j'), 'two', enter], says: ['sent:one\ntwo']},
      'alt+enter': {app: lines, press: ['one', keys.altEnter, 'two', enter], says: ['sent:one\ntwo']},
      'shift+enter': {app: lines, press: ['one', '\x1b[13;2u', 'two', enter], says: ['sent:one\ntwo']},
      up: {app: lines, press: ['one', ctrl('j'), 'two', up, 'X', enter], says: ['sent:oneX\ntwo']},
      down: {app: lines, press: ['one', ctrl('j'), 'two', up, down, 'X', enter], says: ['sent:one\ntwoX']},
      tab: {app: twoFields, press: ['at', tab, 'delhi', enter], says: ['city:delhi']},
      'shift+tab': {app: twoFields, press: ['at', tab, 'delhi', keys.shiftTab, 'las', enter], says: ['sent:atlas']},
      'alt+left': {press: ['one two', keys.altLeft, 'X', enter], says: ['sent:one Xtwo']},
      'alt+right': {press: ['one two', ctrl('a'), keys.altRight, 'X', enter], says: ['sent:oneX two']},
      'ctrl+a': {press: ['one', ctrl('a'), 'X', enter], says: ['sent:Xone']},
      home: {press: ['one', keys.home, 'X', enter], says: ['sent:Xone']},
      'ctrl+e': {press: ['one', ctrl('a'), ctrl('e'), 'X', enter], says: ['sent:oneX']},
      end: {press: ['one', ctrl('a'), keys.end, 'X', enter], says: ['sent:oneX']},
      'ctrl+w': {press: ['one two', ctrl('w'), enter], says: ['sent:one ']},
      'alt+backspace': {press: ['one two', '\x1b\x7f', enter], says: ['sent:one ']},
      'ctrl+u': {press: ['one two', ctrl('u'), 'x', enter], says: ['sent:x']},
    },
  },
  'password-input': {
    app: secret,
    checks: {
      enter: {press: ['hunter2', enter], says: ['sent:hunter2'], shows: '✓ Token  ********'},
      'ctrl+r': {press: ['hunter2', ctrl('r')], shows: 'hunter2'},
      esc: {press: ['hunter2', esc, 60], says: ['cancelled']},
    },
  },
  confirm: {
    app: yesNo,
    checks: {
      left: {press: [ready, right, left, enter], says: ['yes']},
      right: {press: [ready, right, enter], says: ['no']},
      h: {press: [ready, 'l', 'h', enter], says: ['yes']},
      l: {press: [ready, 'l', enter], says: ['no']},
      enter: {press: [ready, enter], says: ['yes'], shows: '✓ Go on?  Yes'},
      y: {press: [ready, 'y'], says: ['yes']},
      n: {press: [ready, 'n'], says: ['no']},
      esc: {press: [ready, esc, 60], says: ['no']},
    },
  },
  'update-card': {
    app: say => <UpdateCard name="atlas" version="1.4.0" onUpdate={() => say('update')} onLater={() => say('later')} />,
    checks: {
      left: {press: [ready, right, left, enter], says: ['update']},
      right: {press: [ready, right, enter], says: ['later']},
      enter: {press: [ready, enter], says: ['update']},
      esc: {press: [ready, esc, 60], says: ['later']},
    },
  },
  select: {
    app: one,
    checks: {
      down: {press: [down, enter], says: ['v2']},
      up: {press: [down, down, up, enter], says: ['v2']},
      j: {press: ['j', enter], says: ['v2']},
      k: {press: ['j', 'j', 'k', enter], says: ['v2']},
      'ctrl+n': {press: [ctrl('n'), enter], says: ['v2']},
      'ctrl+p': {press: [down, down, ctrl('p'), enter], says: ['v2']},
      pagedown: {press: [pageDown, enter], says: ['v4']},
      pageup: {press: [pageDown, pageDown, pageUp, enter], says: ['v4']},
      end: {press: [keys.end, enter], says: ['v12']},
      home: {press: [keys.end, keys.home, enter], says: ['v1']},
      '1': {press: [down, '1', enter], says: ['v1']},
      enter: {press: [enter], says: ['v1'], shows: '✓ Number  Number 1'},
      esc: {press: [esc, 60], says: ['cancelled']},
    },
  },
  'multi-select': {
    app: some,
    checks: {
      down: {press: [down, ' ', enter], says: ['v2']},
      up: {press: [down, down, up, ' ', enter], says: ['v2']},
      space: {press: [' ', down, ' ', up, ' ', enter], says: ['v2']},
      a: {press: ['a', enter], says: ['v1+v2+v3']},
      enter: {press: [' ', enter], says: ['v1'], shows: '✓ Number  Number 1'},
      esc: {press: [esc, 60], says: ['cancelled']},
    },
  },
  'searchable-select': {
    app: found,
    checks: {
      down: {press: ['1', down, enter], says: ['v10']},
      up: {press: ['1', down, down, up, enter], says: ['v10']},
      'ctrl+n': {press: [ctrl('n'), enter], says: ['v2']},
      'ctrl+p': {press: [down, down, ctrl('p'), enter], says: ['v2']},
      pagedown: {press: [pageDown, enter], says: ['v4']},
      pageup: {press: [pageDown, pageDown, pageUp, enter], says: ['v4']},
      enter: {press: ['12', enter], says: ['v12']},
      esc: {press: ['12', esc, 60, enter], says: ['v1']},
    },
  },
  wizard: {
    app: questions,
    checks: {
      enter: {press: ['atlas', enter], shows: 'Step 2 of 2'},
      esc: {press: ['atlas', enter, 150, esc, 60, '2', enter], shows: '✓ Name  atlas2'},
      tab: {press: ['atlas', enter, tab], shows: '✓ City  skipped'},
    },
  },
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
  table: {
    app: say => <Table columns={[{key: 'name', header: 'Service'}]} rows={numbered.map(name => ({name}))} visibleCount={8} onSelect={({name}) => say(name)} />,
    checks: {
      down: {press: [down, enter], says: ['Line 2']},
      j: {press: ['j', enter], says: ['Line 2']},
      up: {press: [down, down, up, enter], says: ['Line 2']},
      k: {press: ['jjk', enter], says: ['Line 2']},
      pagedown: {press: [pageDown, enter], says: ['Line 7']},
      pageup: {press: [pageDown, pageDown, pageUp, enter], says: ['Line 7']},
      end: {press: [keys.end, enter], says: ['Line 40']},
      home: {press: [keys.end, keys.home, enter], says: ['Line 1']},
      enter: {press: [enter], says: ['Line 1']},
    },
  },
  'log-view': {
    app: () => <LogView lines={numbered.map(line => ({text: line}))} height={5} />,
    checks: {
      down: {press: [down], shows: '2 to 6 of 40'},
      j: {press: ['j'], shows: '2 to 6 of 40'},
      up: {press: [down, down, up], shows: '2 to 6 of 40'},
      k: {press: ['jjk'], shows: '2 to 6 of 40'},
      pagedown: {press: [pageDown], shows: '5 to 9 of 40'},
      space: {press: [' '], shows: '5 to 9 of 40'},
      pageup: {press: [pageDown, pageDown, pageUp], shows: '5 to 9 of 40'},
      G: {press: ['G'], shows: '36 to 40 of 40'},
      end: {press: [keys.end], shows: '36 to 40 of 40'},
      g: {press: ['Gg'], shows: '1 to 5 of 40'},
      home: {press: ['G', keys.home], shows: '1 to 5 of 40'},
      f: {app: () => <LogView follow lines={numbered.map(line => ({text: line}))} height={5} />, press: [up, 'f'], shows: 'Following, 40 lines'},
    },
  },
  tree: {
    app: say => <Tree nodes={[{id: 'src', label: 'src', children: [{id: 'a', label: 'a.ts'}]}, {id: 'b', label: 'b.ts'}]} onSelect={({id}) => say(id)} />,
    checks: {
      down: {press: [down, enter], says: ['b']},
      up: {press: [down, up, enter], says: ['src']},
      right: {press: [right, right, enter], says: ['a']},
      l: {press: ['ll', enter], says: ['a']},
      left: {press: [right, right, left, enter], says: ['src']},
      h: {press: ['lhh'], hides: 'a.ts'},
      space: {press: [' '], shows: 'a.ts'},
      enter: {press: [enter], says: ['src']},
    },
  },
  'command-palette': {
    app: say => <CommandPalette commands={['One', 'Two', 'Three'].map(label => ({id: label, label, run: () => say(label)}))} />,
    checks: {
      'ctrl+k': {press: [ctrl('k')], shows: '❯ One'},
      down: {press: [ctrl('k'), down, enter], says: ['Two']},
      'ctrl+n': {press: [ctrl('k'), ctrl('n'), enter], says: ['Two']},
      up: {press: [ctrl('k'), down, down, up, enter], says: ['Two']},
      'ctrl+p': {press: [ctrl('k'), down, down, ctrl('p'), enter], says: ['Two']},
      enter: {press: [ctrl('k'), enter], says: ['One']},
      esc: {press: [ctrl('k'), 'tw', esc, 60], hides: 'Two'},
      'ctrl+c': {press: [ctrl('k'), 'tw', ctrl('c')], hides: 'Two'},
    },
  },
  tabs: {
    app: say => <Tabs tabs={numbered.slice(0, 9).map(id => ({id, label: id.slice(5)}))} onChange={say} />,
    checks: {
      right: {press: [right], says: ['Line 2']},
      l: {press: ['l'], says: ['Line 2']},
      left: {press: [left], says: ['Line 9']},
      h: {press: ['h'], says: ['Line 9']},
      ...Object.fromEntries(numbered.slice(0, 9).map((id, i) => [String(i + 1), {press: [i === 0 ? '51' : String(i + 1)], says: [...(i === 0 ? ['Line 5'] : []), id]}])),
    },
  },
  'split-pane': {
    app: say => <SplitPane left={choose(say, 'left')} right={choose(say, 'right')} />,
    checks: {
      tab: {press: [tab, enter], says: ['right']},
      'shift+tab': {press: [tab, keys.shiftTab, enter], says: ['left']},
    },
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
    while (check.after && !app.text().includes(check.after)) await app.press(50);
    await app.press(...check.press, check.after ? 200 : 40);
    // Work that goes on after the key takes longer on a slow computer.
    for (let i = 0; check.shows && !app.text().includes(check.shows) && i < 400; i++) await app.press(50);
    const text = app.text();
    if (check.says) expect(said).toEqual(check.says);
    if (check.shows) expect(text).toContain(check.shows);
    if (check.hides) expect(text).not.toContain(check.hides);
    if (check.leaves) expect(app.ended()).toBe(true);
    await app.stop();
  });
});
