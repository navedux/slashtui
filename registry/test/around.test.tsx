import {useToast} from '@slashtui/core';
import {keys, openApp} from '@slashtui/core/testing';
import {useEffect} from 'react';
import {describe, expect, test} from 'vitest';
import {AppShell} from '../ui/app-shell.js';
import {CommandPalette} from '../ui/command-palette.js';
import {KeyValueList} from '../ui/key-value-list.js';
import {PromptBox} from '../ui/prompt-box.js';
import {SplitPane} from '../ui/split-pane.js';
import {Text} from '../ui/text.js';
import {Toasts} from '../ui/toast.js';

process.setMaxListeners(0);

const {ctrl, enter, tab} = keys;
const rowWith = (app: {screen(): string[]}, words: string) => app.screen().findIndex(row => row.includes(words));
function Saved() {
  const show = useToast();
  useEffect(() => void show({message: 'Saved', durationMs: 1500}), [show]);
  return null;
}

describe.concurrent('around the content', () => {
  test('a palette gives the keys back, and what was typed is still there', async () => {
    const said: string[] = [];
    const app = await openApp(<><PromptBox onSubmit={({text}) => said.push(`sent:${text}`)} /><CommandPalette commands={[{id: 'a', label: 'Run the tests', run: () => said.push('ran')}]} /></>);
    await app.press('half a tho', ctrl('k'), 'tests', enter, 750, 'ught', enter);
    expect(said).toEqual(['ran', 'sent:half a thought']);
    await app.stop();
  });

  test('a short message comes and goes, and the prompt stays where it is', async () => {
    const app = await openApp(<><PromptBox onSubmit={() => {}} placeholder="Here" /><Toasts /><Saved /></>);
    const before = rowWith(app, 'Here');
    expect(app.text()).toContain('Saved');
    await app.press(1800);
    expect(app.text()).not.toContain('Saved');
    expect(rowWith(app, 'Here')).toBe(before);
    await app.stop();
  });

  test('someone who listens hears a short message, and what they can press', async () => {
    function Deleted() {
      const show = useToast();
      useEffect(() => void show({message: 'Deleted', action: {label: 'undo', key: 'ctrl+z', run: () => {}}}), [show]);
      return null;
    }
    const app = await openApp(<><PromptBox onSubmit={() => {}} /><Toasts /><Deleted /></>, {env: {SLASHTUI_SCREEN_READER: '1'}});
    expect(app.text()).toContain('[info] Deleted. ctrl+z to undo');
    expect(app.text().split('Deleted')).toHaveLength(2);
    await app.stop();
  });

  test('in a narrow window one pane shows, and Tab shows the other', async () => {
    const app = await openApp(<SplitPane leftTitle="Files" rightTitle="Preview" left={<Text>one file</Text>} right={<Text>its text</Text>} />, {size: [70, 20]});
    expect(app.text()).toMatch(/╭ Files ─+ tab Preview ╮/);
    expect(app.text()).not.toContain('its text');
    await app.press(tab);
    expect(app.text()).toMatch(/╭ Preview ─+ tab Files ╮/);
    expect(app.text()).toContain('its text');
    expect(app.text()).not.toContain('one file');
    await app.stop();
  });

  test('a pane is told how wide it is', async () => {
    const app = await openApp(<SplitPane collapseBelow="standard" left={<Text>x</Text>} right={<KeyValueList items={[{key: 'Note', value: 'words that are longer than one of the two panes is wide, so they wrap'}]} />} />, {size: [80, 20]});
    expect(app.rows().every(row => !row.trim() || /[│╮╯]\s*$/.test(row))).toBe(true);
    expect(app.text()).toContain('wrap');
    await app.stop();
  });

  test('a shell fills the window, also when it changes', async () => {
    const app = await openApp(<AppShell header={<Text>top</Text>} status={<Text>bottom</Text>}>{rows => <Text>{`${rows} rows`}</Text>}</AppShell>, {size: [80, 24]});
    expect(app.text()).toContain('19 rows');
    expect(rowWith(app, 'bottom')).toBe(22);
    await app.resize(80, 12);
    await app.settle();
    expect(app.text()).toContain('9 rows');
    expect(rowWith(app, 'bottom')).toBe(10);
    await app.stop();
  });
});
