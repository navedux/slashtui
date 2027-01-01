import {defineTheme, spinners} from '@slashtui/core';
import {keys, openApp, type OpenApp, type OpenOptions} from '@slashtui/core/testing';
import {afterEach, describe, expect, test} from 'vitest';
import {noop} from '../states/kit.js';
import {commands} from '../states/prompt-box.js';
import {theme as highContrast} from '../themes/high-contrast.js';
import {theme as slash} from '../themes/slash.js';
import {Box} from '../ui/box.js';
import {Confirm} from '../ui/confirm.js';
import {MultiSelect} from '../ui/multi-select.js';
import {OptionRows} from '../ui/option-rows.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PlanList} from '../ui/plan-list.js';
import {Progress} from '../ui/progress.js';
import {PromptBox} from '../ui/prompt-box.js';
import {SearchableSelect} from '../ui/searchable-select.js';
import {StreamingTurn} from '../ui/streaming-turn.js';
import {Table} from '../ui/table.js';
import {TextInput} from '../ui/text-input.js';
import {Text} from '../ui/text.js';
import {Tree} from '../ui/tree.js';

let app: OpenApp;
afterEach(() => app.stop());

const card = <PermissionCard title="Run this command?" action="pnpm test" onDecision={noop} />;

describe('answers', () => {
  const cell = (x: number, y: number) => app.emulator.buffer.active.getLine(app.emulator.buffer.active.baseY + y)!.getCell(x)!;
  /** Where the buttons are, and the cell in the middle of each. */
  const buttons = (first = 'Allow once', second = 'Deny') => {
    const y = app.screen().findIndex(row => row.includes(first) && row.includes(second));
    return {y, lit: app.screen()[y]!.indexOf(first), quiet: app.screen()[y]!.indexOf(second)};
  };

  test('are keys where a band can be painted: a face, and under it a side in the shade', async () => {
    app = await openApp(card);
    const {y, lit, quiet} = buttons();
    expect(app.screen()[y]).toBe('    Allow once     Deny  ');
    expect(app.screen()[y + 1]).toBe('  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀ ▀▀▀▀▀▀▀▀');
    // The one in focus has the accent colour, and it reaches as far as the side.
    expect([cell(2, y), cell(lit, y), cell(15, y)].map(one => one.getBgColor())).toEqual([0xf4_f4_f2, 0xf4_f4_f2, 0xf4_f4_f2]);
    expect(cell(16, y).isBgDefault()).toBe(true);
    expect(cell(quiet, y).getBgColor()).toBe(0x2b_2b_2b);
    expect(cell(lit, y + 1).getFgColor()).toBe(0x6b_6b_69);
    expect([cell(quiet, y + 1).getFgColor(), Boolean(cell(quiet, y + 1).isDim())]).toEqual([0x2b_2b_2b, true]);
  });

  test('on a light background the side is darker than the face too', async () => {
    app = await openApp(card, {appearance: 'light'});
    const {y, lit, quiet} = buttons();
    expect([cell(lit, y).getBgColor(), cell(lit, y + 1).getFgColor()]).toEqual([0x1a_1a_1a, 0x92_92_8f]);
    expect([cell(quiet, y).getBgColor(), cell(quiet, y + 1).getFgColor()]).toEqual([0xe6_e6_e3, 0xc4_c4_c0]);
    expect(Boolean(cell(quiet, y + 1).isDim())).toBe(false);
  });

  test('with 256 colours they are the same', async () => {
    app = await openApp(card, {color: 'ansi256'});
    const {y, lit, quiet} = buttons();
    expect([cell(lit, y).getBgColor(), cell(lit, y + 1).getFgColor()]).toEqual([255, 242]);
    expect([cell(quiet, y).getBgColor(), cell(quiet, y + 1).getFgColor(), Boolean(cell(quiet, y + 1).isDim())]).toEqual([236, 236, true]);
  });

  test('in a low window they have no side', async () => {
    app = await openApp(card, {size: [80, 15]});
    const {y} = buttons();
    expect(app.screen()[y + 1]).toBe('');
    expect(app.text()).not.toContain('▀');
  });

  test.each([47, 46])('at %i columns they are narrower before they go under each other, and never touch', async columns => {
    app = await openApp(<Confirm message="Delete it?" yes="Delete the branch" no="Keep it for now" onConfirm={noop} />, {size: [columns, 24]});
    const {y, lit, quiet} = buttons('Delete the branch', 'Keep it for now');
    const between = Array.from({length: quiet - lit}, (_, i) => cell(lit + i, y).isBgDefault()).filter(Boolean);
    expect(between).toHaveLength(1);
    expect(app.screen()[y + 1]!.trim().split(' ').map(side => side.length)).toEqual(columns === 47 ? [21, 19] : [19, 17]);
  });

  test.each([[{NO_COLOR: '1'}], [{FORCE_COLOR: '1'}], [{SLASHTUI_ASCII: '1'}]] as {[key: string]: string}[][])('have a pointer with %j', async env => {
    app = await openApp(card, {env});
    expect(app.text()).not.toContain('▀');
    expect(app.text()).toMatch(/[❯>] \S/);
  });

  test('the light moves with the arrow keys', async () => {
    app = await openApp(card);
    const lit = () => {
      const {y} = buttons();
      return Array.from({length: 60}, (_, x) => cell(x, y).getBgColor() === 0xf4_f4_f2 && cell(x, y).getChars()).filter(Boolean).join('').trim();
    };
    expect(lit()).toBe('Allow once');
    await app.press(700, keys.right, 60);
    expect(lit()).toBe('Deny');
  });
});

describe('frames', () => {
  test('a card has none, and its words start in the third column', async () => {
    app = await openApp(card);
    expect(app.rows()[0]).toBe('  Run this command?');
    expect(app.text()).not.toMatch(/[╭│╰]/);
  });

  test.each(['rounded', 'single', 'double', 'bold', 'bar'] as const)('%s: the title is a row inside', async border => {
    app = await openApp(card, {theme: defineTheme({name: 'framed', border})});
    const at = app.rows().findIndex(row => row.includes('Run this command?'));
    expect(app.rows()[at]).toMatch(/^[│║┃] Run this command\?/);
    expect(at).toBe(border === 'bar' ? 0 : 1);
  });

  test('the prompt always has one', async () => {
    app = await openApp(<PromptBox onSubmit={noop} />);
    expect(app.rows()[0]).toMatch(/^╭─+╮$/);
  });

  test('a box with a height of its own keeps it, title and all', async () => {
    app = await openApp(<Box border="rounded" title="Log" height={6} width={30}><Text>one</Text></Box>);
    expect(app.rows()).toHaveLength(6);
  });
});

test('the chosen row of a list is painted as far as text goes', async () => {
  const rows = ['one', 'two'].map((label, i) => ({id: label, label, focused: i === 0}));
  app = await openApp(<OptionRows rows={rows} above={0} below={0} labelWidth={3} />, {size: [40, 10]});
  const painted = (y: number) => Array.from({length: 40}, (_, x) => app.emulator.buffer.active.getLine(y)!.getCell(x)!.getBgColor() === 0x2b_2b_2b).filter(Boolean).length;
  expect([painted(0), painted(1)]).toEqual([38, 0]);
});

describe('a band', () => {
  /** Where it starts in the row with these words, and how many cells it has. */
  const behind = (words: string) => {
    const y = app.screen().findIndex(row => row.includes(words));
    const cells = Array.from({length: app.emulator.cols}, (_, x) => app.emulator.buffer.active.getLine(y)!.getCell(x)!.getBgColor() === 0x2b_2b_2b);
    return [cells.indexOf(true), cells.filter(Boolean).length];
  };
  const services = [{name: 'atlas-api', city: 'Frankfurt'}, {name: 'atlas-web', city: 'Virginia'}];
  const table = <Table columns={[{key: 'name', header: 'Name'}, {key: 'city', header: 'City'}]} rows={services} onSelect={noop} />;
  const tree = <Tree nodes={[{id: 'src', label: 'src', children: [{id: 'a', label: 'pay.ts'}]}, {id: 'b', label: 'README.md'}]} onSelect={noop} />;
  const none = [-1, 0];

  test('shows the row someone is on in a table and in a tree, as far as the part goes', async () => {
    app = await openApp(table);
    expect([behind('Name'), behind('atlas-api'), behind('atlas-web')]).toEqual([none, [0, 78], none]);
    await app.press(keys.down);
    expect([behind('atlas-api'), behind('atlas-web')]).toEqual([none, [0, 78]]);
    await app.stop();
    app = await openApp(tree);
    expect([behind('src'), behind('README.md')]).toEqual([[0, 78], none]);
  });

  test('and in answers under each other, and in the menu of the prompt', async () => {
    app = await openApp(<PermissionCard title="Run this command?" action="pnpm test" rule="pnpm test" onDecision={noop} />, {size: [48, 24]});
    expect([behind('Allow once'), behind('Deny')]).toEqual([[2, 42], none]);
    await app.stop();
    app = await openApp(<PromptBox onSubmit={noop} commands={commands} />);
    await app.press('/', 60);
    expect([behind(commands[0]!.hint!), behind(commands[1]!.hint!)]).toEqual([[2, 74], none]);
  });

  test('is not there while something else has the keys', async () => {
    app = await openApp(<><PromptBox onSubmit={noop} />{table}{tree}</>);
    expect([behind('atlas-api'), behind('src')]).toEqual([none, none]);
    expect(app.text()).toContain('❯ atlas-api');
  });

  test('stands behind your own words, empty rows too, and behind nobody else\'s', async () => {
    const words = `${'Why does the payment test fail one time in five? '.repeat(2)}\n\nOnly look.`;
    app = await openApp(<><StreamingTurn role="user" content={words} status="done" /><StreamingTurn role="assistant" content="I'll read the test first." status="done" /></>);
    expect(app.screen().slice(0, 5).map(row => row.trimEnd())).toEqual(['❯ Why does the payment test fail one time in five? Why does the payment test', '  fail one time in five?', '', '  Only look.', "  I'll read the test first."]);
    const painted = (y: number) => Array.from({length: 80}, (_, x) => app.emulator.buffer.active.getLine(y)!.getCell(x)!.getBgColor() === 0x2b_2b_2b).filter(Boolean).length;
    expect([0, 1, 2, 3, 4].map(painted)).toEqual([78, 78, 78, 78, 0]);
  });

  test.each([[{NO_COLOR: '1'}], [{FORCE_COLOR: '1'}], [{SLASHTUI_ASCII: '1'}]] as {[key: string]: string}[][])('is nowhere with %j, where the pointer is enough', async env => {
    app = await openApp(<><StreamingTurn role="user" content="Fix it" status="done" />{table}</>, {env});
    const painted = [0, 1, 2, 3].flatMap(y => Array.from({length: 80}, (_, x) => !app.emulator.buffer.active.getLine(y)!.getCell(x)!.isBgDefault())).filter(Boolean);
    expect(painted).toEqual([]);
    expect(app.text()).toMatch(/[❯>] atlas-api/);
  });
});

describe('what someone types', () => {
  const name = <TextInput label="Project name" placeholder="my-app" hint="Also the name of the folder" validate={text => (text === 'My App' ? 'Small letters only' : undefined)} onSubmit={noop} />;
  const branch = <SearchableSelect label="Branch" options={['main', 'pay/refunds'].map(label => ({value: label, label}))} onSubmit={noop} />;
  const line = '─'.repeat(44);
  const colorOf = (y: number) => app.emulator.buffer.active.getLine(y)!.getCell(4)!.getFgColor();

  test('has a line under it, red when something is wrong', async () => {
    app = await openApp(name, {size: [50, 24]});
    expect(app.screen().slice(0, 4)).toEqual(['  Project name', '  ❯ my-app', `  ${line}`, '  Also the name of the folder']);
    expect(colorOf(2)).toBe(0x80_80_80);
    await app.press('My App', keys.enter);
    expect(app.screen().slice(1, 4).map(row => row.trimEnd())).toEqual(['  ❯ My App', `  ${line}`, '  ✗ Small letters only']);
    expect(colorOf(2)).toBe(0xf9_76_76);
  });

  test('is a search when it starts with a slash, and the line is above what it found', async () => {
    app = await openApp(branch, {size: [50, 24]});
    expect(app.screen().slice(0, 4).map(row => row.trimEnd())).toEqual(['  Branch', '  / Type to search', `  ${line}`, '  ❯ main']);
    await app.press('pay');
    expect(app.screen().slice(1, 4).map(row => row.trimEnd())).toEqual(['  / pay', `  ${line}`, '  ❯ pay/refunds']);
  });

  test.each([
    ['in a low window', {size: [50, 15]}],
    ['in a frame, which is a line already', {size: [50, 24], theme: defineTheme({name: 'framed', border: 'rounded'})}],
    ['for someone who listens', {size: [50, 24], env: {SLASHTUI_SCREEN_READER: '1'}}],
  ] as [string, OpenOptions][])('%s it has none', async (_, options) => {
    app = await openApp(name, options);
    expect(app.text()).toContain('my-app');
    expect(app.screen().filter(row => /^[│ ]*─/.test(row))).toEqual([]);
  });

  test('in plain characters the line is one too', async () => {
    app = await openApp(name, {size: [50, 24], ascii: true});
    expect(app.screen()[2]).toBe(`  ${'-'.repeat(44)}`);
  });
});

describe('marks', () => {
  const steps = [
    {id: '1', label: 'Read the test', status: 'done' as const},
    {id: '2', label: 'Stop after three tries', status: 'active' as const},
    {id: '3', label: 'Open a pull request', status: 'todo' as const},
  ];
  test.each([
    ['boxes', '✓■□'],
    ['dots', '●◎○'],
    ['ticks', '✓●·'],
  ] as const)('a plan with %s', async (marks, expected) => {
    app = await openApp(<PlanList title="On it" items={steps} marks={marks} />);
    expect(app.rows()[0]).toBe('  On it  2 left');
    expect(app.rows().slice(1).map(row => row.trim()[0]).join('')).toBe(expected);
  });

  test('a plan in plain characters', async () => {
    app = await openApp(<PlanList items={steps} />, {env: {SLASHTUI_ASCII: '1'}});
    expect(app.rows().map(row => row.trim().slice(0, 3))).toEqual(['[x]', '[*]', '[ ]']);
  });

  test('in a plan a tick has the colour of done, and the full square the bright one', async () => {
    app = await openApp(<PlanList items={steps} />);
    const [done, active, todo] = [0, 1, 2].map(y => app.emulator.buffer.active.getLine(y)!.getCell(0)!.getFgColor());
    expect([done, active, todo]).toEqual([0x8f_c4_6f, 0xf4_f4_f2, 0xa4_a4_a0]);
  });

  test('several answers: a full square is chosen, an empty one is not', async () => {
    app = await openApp(<MultiSelect label="Checks" options={['Types', 'Lint'].map(label => ({value: label, label}))} defaultValue={['Lint']} onSubmit={noop} />);
    expect(app.rows().slice(1, 3).map(row => row.trim())).toEqual(['❯ □ Types', '■ Lint']);
    const mark = (y: number) => app.emulator.buffer.active.getLine(y)!.getCell(4)!.getFgColor();
    expect([mark(1), mark(2)]).toEqual([0xa4_a4_a0, 0xf4_f4_f2]);
  });

  test('where the accent is inside out, the row someone is on is one piece, mark and all', async () => {
    app = await openApp(<MultiSelect label="Checks" options={['Types', 'Lint'].map(label => ({value: label, label}))} onSubmit={noop} />, {theme: highContrast});
    const inverse = (words: string) => {
      const y = app.rows().findIndex(row => row.includes(words));
      const from = app.rows()[y]!.indexOf(words);
      return new Set(Array.from(words, (_, x) => Boolean(app.emulator.buffer.active.getLine(y)!.getCell(from + x)!.isInverse())));
    };
    expect([inverse('❯ □ Types'), inverse('□ Lint')]).toEqual([new Set([true]), new Set([false])]);
  });

  test('what is left of a bar is hatched', async () => {
    app = await openApp(<Progress value={50} width={26} />);
    expect(app.rows()[0]).toBe('  ██████████╱╱╱╱╱╱╱╱╱╱   50%');
  });
});

test('a theme can take another spinner by name', () => {
  expect(defineTheme({...slash, name: 'mine', spinner: 'bars'}).spinner).toEqual(spinners.bars);
});

test('a question with buttons fits next to a long label', async () => {
  app = await openApp(<Confirm message="Delete the branch?" yes="Delete the branch and everything in it" onConfirm={noop} />, {size: [48, 24]});
  expect(app.rows().every(row => row.length <= 46)).toBe(true);
});
