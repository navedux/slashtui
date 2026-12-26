import {defineTheme, spinners} from '@slashtui/core';
import {keys, openApp, type OpenApp} from '@slashtui/core/testing';
import {afterEach, describe, expect, test} from 'vitest';
import {noop} from '../states/kit.js';
import {theme as slash} from '../themes/slash.js';
import {Box} from '../ui/box.js';
import {Confirm} from '../ui/confirm.js';
import {OptionRows} from '../ui/option-rows.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PlanList} from '../ui/plan-list.js';
import {Progress} from '../ui/progress.js';
import {PromptBox} from '../ui/prompt-box.js';
import {Text} from '../ui/text.js';

let app: OpenApp;
afterEach(() => app.stop());

const card = <PermissionCard title="Run this command?" action="pnpm test" onDecision={noop} />;

describe('answers', () => {
  test('are slanted buttons where a band can be painted, and the one in focus is in the accent colour', async () => {
    app = await openApp(card);
    const row = app.rows().find(text => text.includes('◢'))!;
    expect(row).toMatch(/◢ Run once ◤ ◢ Don't run ◤|◢ .+ ◤ ◢ .+ ◤/);
    const y = app.screen().indexOf(row);
    const cell = (x: number) => app.emulator.buffer.active.getLine(app.emulator.buffer.active.baseY + y)!.getCell(x)!;
    const first = row.indexOf('◢');
    const second = row.indexOf('◢', first + 1);
    expect(cell(first).getFgColor()).toBe(0xff_d2_1f);
    expect(cell(first + 2).getBgColor()).toBe(0xff_d2_1f);
    expect(cell(second + 2).getBgColor()).toBe(0x2b_2b_2b);
  });

  test.each([[{NO_COLOR: '1'}], [{FORCE_COLOR: '1'}], [{SLASHTUI_ASCII: '1'}]] as {[key: string]: string}[][])('have a pointer with %j', async env => {
    app = await openApp(card, {env});
    expect(app.text()).not.toContain('◢');
    expect(app.text()).toMatch(/[❯>] \S/);
  });

  test('the button moves with the arrow keys', async () => {
    app = await openApp(card);
    const row = () => app.screen().findIndex(text => text.includes('◢'));
    const lit = () => {
      const line = app.emulator.buffer.active.getLine(app.emulator.buffer.active.baseY + row())!;
      return Array.from({length: 60}, (_, x) => line.getCell(x)!.getBgColor() === 0xff_d2_1f && line.getCell(x)!.getChars()).filter(Boolean).join('');
    };
    const before = lit();
    await app.press(700, keys.right, 60);
    expect(lit()).not.toBe(before);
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

describe('marks', () => {
  const steps = [
    {id: '1', label: 'Read the test', status: 'done' as const},
    {id: '2', label: 'Stop after three tries', status: 'active' as const},
    {id: '3', label: 'Open a pull request', status: 'todo' as const},
  ];
  test.each([
    ['boxes', '☒▣☐'],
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
