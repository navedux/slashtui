import {textWidth, wrapText} from '@slashtui/core';
import {keys, openApp, runAsLog, type OpenOptions} from '@slashtui/core/testing';
import {describe, expect, test} from 'vitest';
import {crooked} from '../../../registry/test/grid.js';
import {Gallery} from '../src/gallery.js';
import {parts} from '../src/parts.js';

process.setMaxListeners(0);

const open = (options?: OpenOptions) => openApp(<Gallery />, {fullScreen: true, size: [100, 30], ...options});
const add = (name: string) => `npx shadcn@latest add https://slashui.dev/r/${name}.json`;
/** Longer than a key that's held down. */
const calm = 750;
/** Finds a part and stands on it. */
const find = (words: string) => ['/', 60, words, 60, keys.enter, 60];

describe.concurrent('the gallery', () => {
  test('starts on a whole screen, and says how to add it and what the keys do', async () => {
    const app = await open();
    const [text, first] = [app.text(), app.rows()[0]];
    await app.stop();
    expect(first).toContain('slashtui');
    expect(text).toMatch(/❯ AgentTurn/);
    expect(text).toContain(add('agent-turn'));
    for (const hint of ['↑↓ choose', '↵ try it', '/ find', 'q quit', 't theme slash', 'f frame rounded', 'd density comfortable']) expect(text).toContain(hint);
  });

  test('at 80 columns every sentence is there to its end', () => {
    expect(parts.filter(({line}) => wrapText(line, 46).length > 2).map(({name, line}) => `${name}: ${line}`)).toEqual([]);
  });

  test('the finder fits, and shows a list to scroll and not a wall', async () => {
    for (const rows of [24, 40]) {
      const app = await open({size: [80, rows]});
      await app.press('/', 60);
      const screen = app.screen();
      expect(crooked(screen)).toEqual([]);
      expect(screen.some(row => row.startsWith('╰'))).toBe(true);
      expect(screen.filter(row => row.startsWith('│')).length).toBeLessThanOrEqual(16);
      await app.stop();
    }
  });

  test('says how many parts are out of view, and counts nothing else', async () => {
    const app = await open({size: [80, 24]});
    /** The parts on the left or in the finder, and what "39 more" says about the rest. */
    const counted = () => {
      const left = app.screen().map(row => row.slice(0, 27));
      const seen = left.filter(row => parts.some(({title}) => new RegExp(`^[ │]+(❯ )? *${title}( |$)`).test(row))).length;
      return seen + left.reduce((sum, row) => sum + Number(/(\d+) more/.exec(row)?.[1] ?? 0), 0);
    };
    const found = [counted()];
    await app.press(...Array.from({length: 20}, () => [keys.down, 20]).flat(), 60);
    found.push(counted());
    await app.press(keys.end, 60);
    found.push(counted());
    await app.press('/', 60);
    found.push(counted());
    await app.stop();
    expect(found).toEqual([parts.length, parts.length, parts.length, parts.length]);
  });

  test.each([[80, 24], [120, 40], [48, 24], [70, 14]])('every part fits in %i by %i', async (columns, rows) => {
    const app = await open({size: [columns, rows]});
    const bad: string[] = [];
    for (const {title} of parts) {
      const screen = app.screen();
      if (!screen.some(row => row.includes(`❯ ${title}`))) bad.push(`${title}: the pointer isn't on it`);
      if (screen.filter(Boolean).some(row => textWidth(row) > columns - 2)) bad.push(`${title}: too wide`);
      if (!screen.some(row => row.includes('q quit'))) bad.push(`${title}: the keys are gone`);
      // The line between the two sides stands in every row, so only what's right of it counts.
      const inside = screen.map(row => row.slice(columns < 60 ? 0 : 28));
      if (crooked(inside).length > 0) bad.push(`${title}: ${crooked(inside)[0]}`);
      await app.press(keys.down, 40);
    }
    await app.stop();
    expect(bad).toEqual([]);
  });

  test('plays a part by itself, and stands still for someone who asked for that', async () => {
    const [moving, still] = await Promise.all([open(), open({reducedMotion: true})]);
    for (const app of [moving, still]) await app.press(...find('text-input'), 2500);
    expect(moving.text()).toMatch(/atlas/i);
    expect(still.text()).toContain('my-app');
    expect(still.text()).not.toMatch(/atlas/i);
    await Promise.all([moving.stop(), still.stop()]);
  });

  test('gives the part the whole window and the keys, so its own letters are only letters', async () => {
    const app = await open();
    await app.press(...find('prompt-box'), calm, keys.enter, 60);
    expect(app.text()).not.toContain('Transcript');
    await app.press('quit the test, find it');
    expect(app.text()).toContain('❯ quit the test, find it');
    expect(app.text()).toContain('ctrl+g back');
    await app.press(keys.ctrl('g'), 60);
    expect(app.text()).toMatch(/❯ PromptBox/);
    expect(app.text()).toContain('t theme slash');
    expect(app.ended()).toBe(false);
    await app.stop();
  });

  test('a part that is over stays, and can start again or go back to the list', async () => {
    const app = await open();
    await app.press(...find('text-input'), calm, keys.enter, 60, 'atlas', keys.enter, 60);
    expect(app.text()).toContain('Next: cd atlas');
    expect(app.text()).toContain('↵ again');
    await app.press(calm, keys.enter, 60);
    expect(app.text()).not.toContain('Next: cd atlas');
    await app.press('shop', keys.enter, 60);
    expect(app.text()).toContain('Next: cd shop');
    await app.press(keys.esc, 60);
    expect(app.text()).toMatch(/❯ TextInput/);
    expect(app.ended()).toBe(false);
    await app.stop();
  });

  test('changes the theme, the frame and the density of what is on screen', async () => {
    const app = await open();
    await app.press(...find('text-input'), 'f', 60);
    expect(app.text()).toContain('f frame bar');
    expect(app.text()).not.toContain('╭');
    await app.press('f', 60);
    expect(app.text()).toContain('┌');
    await app.press('t', 60, 'd', 60);
    expect(app.text()).toContain('t theme tokyo-night');
    expect(app.text()).toContain('d density compact');
    expect(app.text(), 'a frame someone chose stays').toContain('┌');
    await app.stop();
  });

  test('finds a part by its name or by what it is for', async () => {
    const app = await open();
    await app.press('/', 60, 'branches', 60);
    expect(app.text()).toContain('❯ SearchableSelect');
    await app.press(keys.esc, 60);
    expect(app.text()).toMatch(/❯ AgentTurn/);
    await app.press(...find('model'));
    expect(app.text()).toContain(add('model-selector'));
    await app.stop();
  });

  test('knows the words people bring from the web', async () => {
    const found = async (words: string) => {
      const app = await open({size: [80, 24]});
      await app.press('/', 60, words, 80);
      const screen = app.text();
      await app.stop();
      return parts.map(({title}) => title).filter(title => new RegExp(`[│❯] +${title} `).test(screen));
    };
    expect(await found('dropdown')).toEqual(['Select', 'SearchableSelect']);
    expect(await found('approve')).toEqual(['DiffApproval', 'PermissionCard']);
    expect(await found('checkbox')).toEqual(['MultiSelect']);
  });

  test('in a narrow window it is the list, and Enter opens a part', async () => {
    const app = await open({size: [48, 24]});
    await app.press(...find('confirm'), calm, keys.enter, 100);
    expect(app.text()).toContain('Delete the branch');
    await app.press(keys.ctrl('g'), 60);
    expect(app.text()).toMatch(/❯ Confirm/);
    await app.stop();
  });

  test('someone who listens gets the list, and nothing that plays by itself', async () => {
    const app = await open({env: {SLASHTUI_SCREEN_READER: '1'}});
    await app.press(keys.down, keys.down, 1500);
    expect(app.text()).toContain('PromptBox');
    expect(app.text()).not.toContain('Fix @cha');
    expect(app.text()).not.toContain('[');
    await app.stop();
  });
});

test('q leaves, and says which part was looked at last', async () => {
  const seen: string[] = [];
  const app = await openApp(<Gallery onChange={({name}) => seen.push(name)} />, {fullScreen: true});
  await app.press(...find('toast'), 'q', 100);
  expect(app.ended()).toBe(true);
  expect(seen.at(-1)).toBe('toast');
});

// These four have a prompt, and that asks for a second Ctrl+C before it leaves.
test.each(['agent-turn', 'prompt-box', 'token-status-bar', 'help-overlay'])('Ctrl+C gets out of %s, and then out of the demo', async name => {
  const app = await open();
  await app.press(...find(name), calm, keys.enter, 60);
  for (let i = 0; i < 5 && !app.text().includes('↵ again'); i++) await app.press(keys.ctrl('c'), 60);
  expect(app.text()).toContain('↵ again');
  await app.press(calm, keys.enter, 60);
  expect(app.text()).not.toContain('↵ again');
  for (let i = 0; i < 6 && !app.ended(); i++) await app.press(keys.ctrl('c'), 60);
  expect(app.ended()).toBe(true);
  process.exitCode = undefined;
});

test('in a log it is a table of all parts', async () => {
  const {out, err} = await runAsLog(<Gallery />);
  for (const {name} of parts) expect(out).toMatch(new RegExp(`^${name} `, 'm'));
  expect(out).not.toMatch(/\x1b|[│╭❯]/);
  expect(err).toContain('Run it in a terminal');
});
