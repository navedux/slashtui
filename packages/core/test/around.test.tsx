import {Box, Text} from 'ink';
import {useEffect, useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useToast, useToasts, type ToastInput} from '../src/app/toasts.js';
import {useFullView} from '../src/history/full-view.js';
import {usePalette, type PaletteOptions} from '../src/input/palette.js';
import {useTextEntry} from '../src/input/text-entry.js';
import {useTree} from '../src/input/tree.js';
import {FocusScope, useFocusable, useHints, useKeys} from '../src/keys/hooks.js';
import {usePane} from '../src/keys/panes.js';
import {useTabs, type TabsOptions} from '../src/keys/tabs.js';
import {keys, open, runAsLog} from './app.js';

type Say = (line: string) => void;
const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};
const {tab, enter, esc, down, left, right, ctrl} = keys;

function Place({name}: {name: string}) {
  const {focused} = useFocusable();
  return <Text>{focused ? '❯' : ' '}{name}</Text>;
}
function Side({name, say}: {name: string; say: Say}) {
  const {focused, current} = usePane();
  useKeys([{keys: ['x'], command: 'x'}], () => say(name));
  return <Text>{name}{focused ? ' has the keys' : ''}{current ? ' shows' : ''}</Text>;
}
function Two({say, first, second}: {say: Say; first?: boolean; second?: boolean}) {
  return (
    <>
      <FocusScope pane autoFocus={first}><Side name="left" say={say} /><Place name="a" /><Place name="b" /></FocusScope>
      <FocusScope pane autoFocus={second}><Side name="right" say={say} /></FocusScope>
      <Place name="below" />
    </>
  );
}
const state = (app: {rows(): string[]}) => app.rows().filter(Boolean).map(row => row.trim()).filter(row => row.startsWith('❯') || row.includes('has the keys') || row.includes('shows'));

describe.concurrent('panes', () => {
  test('Tab goes through every place, and to a pane that has none', async () => {
    const app = await open(<Two say={() => {}} />);
    expect(state(app)).toEqual(['left has the keys shows', '❯a']);
    await app.press(tab);
    expect(state(app)).toEqual(['left has the keys shows', '❯b']);
    await app.press(tab);
    expect(state(app)).toEqual(['right has the keys shows']);
    await app.press(tab);
    // The one that had the keys last still shows, for when there's only room for one.
    expect(state(app)).toEqual(['right shows', '❯below']);
    await app.press(tab);
    expect(state(app)).toEqual(['left has the keys shows', '❯a']);
    await app.stop();
  });

  test('keys of a pane work only while it has them', async () => {
    const {said, say} = listen();
    const app = await open(<Two say={say} />);
    await app.press('x', tab, tab, 'x', tab, 'x');
    expect(said).toEqual(['left', 'right']);
    await app.stop();
  });

  test('the app can say which one has the keys', async () => {
    function Asked() {
      const [second, setSecond] = useState(false);
      useKeys([{keys: ['s'], command: 'second'}], () => setSecond(true));
      return <Two say={() => {}} second={second} />;
    }
    const app = await open(<Asked />);
    await app.press('s');
    expect(state(app)).toEqual(['right has the keys shows']);
    await app.stop();
  });
});

const issues = [{id: 'open', label: 'Open'}, {id: 'closed', label: 'Closed', disabled: true}, {id: 'mine', label: 'Mine'}, {id: 'all', label: 'All'}];
function Bar(options: Partial<TabsOptions>) {
  const {activeId, index} = useTabs({tabs: issues, ...options});
  return <Text>{activeId} {index + 1}</Text>;
}

describe.concurrent('tabs', () => {
  test('arrows, letters and numbers, past one that is off, and around', async () => {
    const {said, say} = listen();
    const app = await open(<Bar onChange={say} />);
    expect(app.rows()[0]).toBe('open 1');
    await app.press(right, 'l', 'l', left, 'h', '1', '2', '4');
    expect(said).toEqual(['mine', 'all', 'open', 'all', 'mine', 'open', 'all']);
    expect(app.rows()[0]).toBe('all 4');
    await app.stop();
  });

  test('the app keeps it', async () => {
    const {said, say} = listen();
    const app = await open(<Bar activeId="mine" onChange={say} />);
    await app.press(right);
    expect(said).toEqual(['all']);
    expect(app.rows()[0]).toBe('mine 3');
    await app.stop();
  });

  test('tabs that come late, and an open one that goes', async () => {
    const {said, say} = listen();
    function Loads() {
      const [tabs, setTabs] = useState<typeof issues>([]);
      useKeys([{keys: ['a'], command: 'all'}, {keys: ['x'], command: 'less'}], command => setTabs(command === 'all' ? issues : issues.slice(0, 1)));
      return <Bar tabs={tabs} onChange={say} />;
    }
    const app = await open(<Loads />);
    await app.press('a');
    expect(app.rows()[0]).toBe('open 1');
    await app.press(right, 'x');
    expect(app.rows()[0]).toBe('open 1');
    // The app shows what belongs to a tab, so it has to hear about each of them.
    expect(said).toEqual(['open', 'mine', 'open']);
    await app.stop();
    const unknown = await open(<Bar activeId="gone" onChange={say} />);
    expect(unknown.rows()[0]).toBe('open 1');
    expect(said).toHaveLength(3);
    await unknown.stop();
  });

  test('a tree beside it keeps its own left and right', async () => {
    function Files() {
      const tree = useTree({nodes: [{id: 'src', label: 'src', children: [{id: 'a', label: 'a.ts'}]}], onSelect: () => {}});
      return tree.rows.map(({id}) => <Text key={id}>{id}</Text>);
    }
    const {said, say} = listen();
    const app = await open(<><Bar onChange={say} /><Files /></>);
    await app.press(right);
    expect(said).toEqual([]);
    expect(app.rows().filter(Boolean)).toEqual(['open 1', 'src', 'a']);
    await app.stop();
  });
});

function Shown() {
  return <Box flexDirection="column">{useToasts().map(({id, message}) => <Text key={id}>toast {message}</Text>)}</Box>;
}
function Pager() {
  useFullView(() => <Text>everything</Text>, true);
  return null;
}
function Buttons({of, say}: {of: Record<string, ToastInput>; say?: Say}) {
  const show = useToast();
  useKeys(Object.keys(of).map(key => ({keys: [key], command: key})), key => {
    show(of[key]!);
    say?.(key);
  });
  return null;
}
function Typing() {
  const entry = useTextEntry({label: 'Name', width: 40});
  return <Text>typed {entry.rows.join('')}</Text>;
}
const toasts = (app: {rows(): string[]}) => app.rows().filter(row => row.startsWith('toast')).map(row => row.slice(6));

describe.concurrent('toasts', () => {
  test('at most three, and the oldest goes first', async () => {
    const app = await open(<><Buttons of={{a: {message: 'one'}, b: {message: 'two'}, c: {message: 'three'}, d: {message: 'four'}}} /><Shown /></>);
    await app.press('a', 'b', 'c', 'd');
    expect(toasts(app)).toEqual(['two', 'three', 'four']);
    await app.stop();
  });

  test('the same words again are one toast, with its whole time', async () => {
    const app = await open(<><Buttons of={{a: {message: 'Saved', durationMs: 1500}}} /><Shown /></>);
    await app.press('a', 1000, 'a', 1000);
    expect(toasts(app)).toEqual(['Saved']);
    await app.press(1000);
    expect(toasts(app)).toEqual([]);
    await app.stop();
  });

  test('its key works while someone types, and takes it away', async () => {
    const {said, say} = listen();
    function Start() {
      const show = useToast();
      useEffect(() => void show({message: 'Deleted', action: {label: 'undo', key: 'ctrl+z', run: () => say('undone')}}), [show]);
      return null;
    }
    const app = await open(<><Start /><Typing /><Shown /></>);
    await app.press('abc', ctrl('z'));
    expect(said).toEqual(['undone']);
    expect(app.text()).toContain('typed abc');
    expect(toasts(app)).toEqual([]);
    await app.press(ctrl('z'));
    expect(said).toEqual(['undone']);
    await app.stop();
  });

  test('its time stands still while another program has the terminal', async () => {
    let done = () => {};
    const app = await open(
      <><Buttons of={{a: {message: 'Saved', durationMs: 1000}}} /><Shown /><Pager /></>,
      {pager: () => new Promise<void>(resolve => (done = resolve))},
    );
    await app.press('a', ctrl('o'), 1500);
    done();
    await app.press(60);
    expect(toasts(app)).toEqual(['Saved']);
    await app.press(1200);
    expect(toasts(app)).toEqual([]);
    await app.stop();
  });
});

const commands: PaletteOptions['commands'] = [
  {id: 'test', label: 'Run the tests', shortcut: 'ctrl+t'},
  {id: 'branch', label: 'Switch branch', group: 'Git'},
  {id: 'push', label: 'Push', group: 'Git', disabled: true},
  {id: 'theme', label: 'Change the theme', keywords: ['colour']},
];
function Finder({say, ...options}: Partial<PaletteOptions> & {say: Say}) {
  const palette = usePalette({commands: commands.map(command => ({...command, run: () => say(`run:${command.id}`)})), onOpenChange: isOpen => say(isOpen ? 'open' : 'close'), ...options});
  const hints = useHints();
  if (!palette.open) return <Text>keys: {hints.map(({label}) => label).join(', ')}</Text>;
  return (
    <Box flexDirection="column">
      <Text>search {palette.query.text}</Text>
      {palette.above > 0 && <Text>{palette.above} above</Text>}
      {palette.rows.map(({id, command, heading, focused}) => <Text key={id}>{heading ? `[${heading}]` : `${focused ? '❯' : '-'}${command?.label}`}</Text>)}
      {palette.below > 0 && <Text>{palette.below} below</Text>}
      {palette.total === 0 && <Text>nothing</Text>}
    </Box>
  );
}
const rows = (app: {rows(): string[]}) => app.rows().filter(Boolean);
const k = ctrl('k');

describe.concurrent('a palette', () => {
  test('opens with ctrl+k, groups its commands, and Enter runs one after it has closed', async () => {
    const {said, say} = listen();
    const app = await open(<Finder say={say} />);
    expect(rows(app)).toEqual(['keys: commands']);
    await app.press(k);
    expect(rows(app)).toEqual(['search', '[Commands]', '❯Run the tests', '-Change the theme', '[Git]', '-Switch branch', '-Push']);
    await app.press(down, down, enter);
    expect(said).toEqual(['open', 'close', 'run:branch']);
    expect(rows(app)).toEqual(['keys: commands']);
    await app.stop();
  });

  test('what is out of view is counted in commands, and not in rows', async () => {
    const {say} = listen();
    const app = await open(<Finder say={say} maxVisible={4} />);
    await app.press(k);
    expect(rows(app)).toEqual(['search', '[Commands]', '❯Run the tests', '-Change the theme', '2 below']);
    await app.press(down, down);
    expect(rows(app)).toEqual(['search', '2 above', '[Git]', '❯Switch branch', '-Push']);
    await app.stop();
  });

  test('the last ones come first, and only once', async () => {
    const {say} = listen();
    const app = await open(<Finder say={say} />);
    await app.press(k, 'theme', enter, 200, k);
    expect(rows(app).slice(1, 4)).toEqual(['[Recent]', '❯Change the theme', '[Commands]']);
    expect(app.text().split('Change the theme')).toHaveLength(2);
    await app.stop();
  });

  test('the app can say what came last', async () => {
    const {say} = listen();
    const app = await open(<Finder say={say} recentIds={['branch', 'gone', 'push']} />);
    await app.press(k);
    expect(rows(app).slice(1, 4)).toEqual(['[Recent]', '❯Switch branch', '[Commands]']);
    await app.stop();
  });

  test('keeps the keys, also the ones that come at once', async () => {
    const {said, say} = listen();
    const app = await open(<><Typing /><Finder say={say} /></>);
    await app.press(`${k}colour`);
    expect(rows(app)).toEqual(['typed', 'search colour', '❯Change the theme']);
    await app.press(enter);
    expect(said).toEqual(['open', 'close', 'run:theme']);
    await app.stop();
  });

  test('Esc and ctrl+c close it at once, and it is empty the next time', async () => {
    const {said, say} = listen();
    const app = await open(<Finder say={say} />);
    await app.press(k, 'zzz');
    expect(rows(app)).toEqual(['search zzz', 'nothing']);
    await app.press(esc, 60, k);
    expect(rows(app)[0]).toBe('search');
    await app.press(ctrl('c'));
    expect(said).toEqual(['open', 'close', 'open', 'close']);
    expect(app.ended()).toBe(false);
    await app.stop();
  });

  test('the app keeps it open', async () => {
    const {said, say} = listen();
    const app = await open(<Finder say={say} open />);
    expect(rows(app)[0]).toBe('search');
    await app.press(esc, 60);
    expect(said).toEqual(['close']);
    expect(rows(app)[0]).toBe('search');
    await app.stop();
  });

  test('a command that is off shows in a search, and cannot be run', async () => {
    const {said, say} = listen();
    const app = await open(<Finder say={say} />);
    await app.press(k, 'push');
    expect(rows(app)).toEqual(['search push', '-Push']);
    await app.press(enter);
    expect(said).toEqual(['open']);
    await app.stop();
  });
});

// One after the other: a process has one exit code.
describe('in a log', () => {
  test('a toast is one line, at once', async () => {
    function Saved() {
      const show = useToast();
      useEffect(() => {
        show({message: 'Saved', description: 'In atlas.json', tone: 'success'});
        show({message: 'No network', tone: 'danger', action: {label: 'try again', key: 'ctrl+r', run: () => {}}});
      }, [show]);
      return <Shown />;
    }
    expect(await runAsLog(<Saved />)).toMatchObject({out: '', err: '[ok] Saved: In atlas.json\n[error] No network\n'});
  });

  test('a palette and tabs say nothing', async () => {
    expect(await runAsLog(<><Finder say={() => {}} open /><Bar /></>)).toMatchObject({out: '', err: ''});
  });
});
