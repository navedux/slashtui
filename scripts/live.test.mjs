import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {afterEach, beforeAll, expect, test, vi} from 'vitest';
import {paint} from '../apps/docs/live/paint.js';
import {themes} from '../packages/demo/src/themes.ts';
import {buildLive} from './live.mjs';
import {tallest} from './site-pages.mjs';

// What a browser has and Node hasn't, as far as the engine uses it.
globalThis.window ??= globalThis;
globalThis.requestAnimationFrame ??= draw => setTimeout(draw, 0);
// A browser's timer is a number, and Node's is an object with more in it.
for (const name of ['setTimeout', 'setInterval']) {
  const start = globalThis[name];
  globalThis[name] = (...given) => Number(start(...given));
}
delete globalThis.setImmediate;
delete globalThis.clearImmediate;
function newCanvas() {
  const colors = new Set();
  // Where the squares of a list were drawn, from the left edge of the canvas.
  const squares = [];
  let from = 0;
  const does = {
    measureText: () => ({width: 1}),
    setTransform: (a, b, c, d, x) => (from = x),
    strokeRect: x => squares.push(from + x),
  };
  const at = new Proxy({}, {
    get: (_, name) => does[name] ?? (() => {}),
    set(_, name, value) {
      if (name === 'fillStyle') colors.add(value);
      return true;
    },
  });
  return {width: 0, height: 0, style: {}, colors, squares, getContext: () => at};
}

let live;
beforeAll(async () => {
  const folder = mkdtempSync(join(tmpdir(), 'live-'));
  await buildLive(folder);
  live = await import(/* @vite-ignore */ pathToFileURL(join(folder, 'live.js')).href);
});

const open = [];
async function start(part, more = {}) {
  const canvas = newCanvas();
  const app = await live.mount(canvas, {part, still: true, ...more});
  open.push(app);
  const shows = text => vi.waitFor(() => expect(app.text()).toMatch(text), {timeout: 5000});
  return {app, canvas, shows};
}
afterEach(() => Promise.all(open.splice(0).map(app => app.stop())));

test('a part draws itself on the canvas', async () => {
  const {canvas, shows} = await start('confirm');
  await shows(/Delete the branch/);
  await vi.waitFor(() => expect(canvas.colors).toContain('#f97676'));
  expect(canvas.width).toBeGreaterThan(300);
});

test('a mark in the first column is not cut off at the edge', async () => {
  const {canvas, shows} = await start('plan-list');
  await shows(/Fix the payment test/);
  await vi.waitFor(() => expect(canvas.squares.length).toBeGreaterThan(0));
  expect(Math.min(...canvas.squares)).toBeGreaterThanOrEqual(1);
});

test.each(['▀', '█', ' '])('a band and a row of %j have no gap between two cells, however wide the place is', sign => {
  const cell = new Proxy({getWidth: () => 1, getChars: () => sign, getBgColor: () => 0, isBgRGB: () => sign === ' '}, {get: (own, name) => own[name] ?? (() => false)});
  const gaps = [];
  for (let width = 300; width < 540; width++) {
    const pieces = [];
    const at = new Proxy({fillRect: (x, _, width) => pieces.push([x, x + width])}, {get: (own, name) => own[name] ?? (() => {}), set: () => true});
    paint({style: {}, getContext: () => at}, {columns: 60, line: () => ({getCell: () => cell})}, {rows: 1, size: width / 60 / 0.6, colors: {}, font: ''});
    if (pieces.some(([from], i) => i > 0 && from !== pieces[i - 1][1])) gaps.push(width);
  }
  expect(gaps).toEqual([]);
});

test('a lower window keeps the end of a long screen, like a terminal does', async () => {
  const {app, shows} = await start('agent-turn', {columns: 48, window: 20, rows: 20, options: {request: 'Fix the payment test', pace: 0}});
  await shows(/Approve/);
  expect(app.text().split('\n')).toHaveLength(20);
});

test('a screen that needs a moment is only shown once it is full, also when someone takes the keys', async () => {
  const seen = [];
  const {app} = await start('agent-turn', {columns: 48, window: 26, rows: 26, settle: 1200, play: [1500, ':down', 300, ':up', 60_000], still: false, options: {request: 'Fix the payment test', pace: 0}, onChange: () => seen.push(app?.text() ?? '')});
  await vi.waitFor(() => expect(seen.length).toBeGreaterThan(2), {timeout: 5000});
  app.start();
  const before = seen.length;
  await vi.waitFor(() => expect(seen.length).toBeGreaterThan(before), {timeout: 5000});
  for (const text of seen) expect(text).toMatch(/Approve/);
}, 15_000);

const session = {columns: 48, window: 26, rows: 26, options: {request: 'Fix the payment test', pace: 0}};

test('a visitor answers the session on the first page to its end, and it keeps its height', async () => {
  const heights = new Set();
  const onLeave = vi.fn();
  const {app, shows} = await start('agent-turn', {...session, settle: 900, onLeave, onChange: ({rows}) => heights.add(rows)});
  app.start();
  await shows(/❯ Approve/);
  app.press('enter');
  await shows(/Run this command\?/);
  await new Promise(resolve => setTimeout(resolve, 1000)); // a new question takes no key that could be meant for the last one
  app.press('left');
  app.press('enter');
  await shows(/Fixed\./);
  app.press('esc');
  await vi.waitFor(() => expect(onLeave).toHaveBeenCalledOnce());
  expect([...heights]).toEqual([26]);
}, 15_000);

test('a key from before it is full waits, and nobody loses it', async () => {
  const {app, shows} = await start('agent-turn', {...session, settle: 1000});
  app.start();
  app.press('down');
  await shows(/❯ Reject/);
});

test('says when Tab goes to a question instead of leaving', async () => {
  const {app, shows} = await start('agent-turn', session);
  app.start();
  await shows(/❯ Approve/);
  expect(app.takesTab).toBe(false);
  await new Promise(resolve => setTimeout(resolve, 600));
  app.press('a');
  await shows(/tab to answer/);
  expect(app.takesTab).toBe(true);
  app.press('tab');
  await shows(/❯ Approve/);
});

test('it takes keys after start, and not before', async () => {
  const {app, shows} = await start('text-input', {options: {placeholder: 'my-app'}});
  await shows(/my-app/);
  app.press('z');
  app.start();
  await shows(/my-app/);
  for (const letter of 'shop') app.key({key: letter});
  await shows(/shop/);
  expect(app.text()).not.toMatch(/z/);
  expect(app.key({key: 'v', metaKey: true})).toBe(false);
});

test('a key button gives a part the keys and presses one, also the first time', async () => {
  const {app, shows} = await start('agent-turn', {options: {pace: 0}});
  await shows(/payment test/);
  app.start();
  app.press('enter');
  await shows(/ Approve +Reject /);
});

test('the whole session is never higher than its picture, so nothing under it moves', async () => {
  const heights = new Set();
  const {app, shows} = await start('agent-turn', {columns: 48, rows: 39, options: {pace: 0}, onChange: ({rows}) => heights.add(rows)});
  app.start();
  app.press('enter');
  await shows(/❯ Approve/);
  await new Promise(resolve => setTimeout(resolve, 600));
  app.press('enter');
  await shows(/Run this command\?/);
  await new Promise(resolve => setTimeout(resolve, 300));
  expect([...heights]).toEqual([39]);
}, 15_000);

test('Esc gives the keys back when the part has no use for it', async () => {
  const onLeave = vi.fn();
  const {app, shows} = await start('loader', {onLeave});
  await shows(/Thinking/);
  app.start();
  app.key({key: 'Escape'});
  await vi.waitFor(() => expect(onLeave).toHaveBeenCalledOnce());
});

test('options and looks change what runs, without starting it over', async () => {
  const {app, canvas, shows} = await start('text-input', {options: {label: 'Name'}});
  app.start();
  await shows(/Name/);
  for (const letter of 'shop') app.key({key: letter});
  await shows(/shop/);
  app.setOptions({label: 'Folder'});
  await shows(/Folder[^]*shop/);
  app.setLook({theme: 'slash', accent: '#12ab34', border: 'rounded'});
  await shows(/╭[^]*shop/);
  await vi.waitFor(() => expect(canvas.colors).toContain('#12ab34'));
  app.setColumns(48);
  await vi.waitFor(() => expect(Math.max(...app.text().split('\n').map(line => line.length))).toBeLessThanOrEqual(48));
  await shows(/shop/);
});

test('a key that waited is not overtaken by the ones after it', async () => {
  const {app, shows} = await start('text-input', {options: {label: 'Name'}});
  await shows(/Name/);
  app.start();
  app.key({key: 's'});
  // The page is busy until after it takes keys, so the wait of the first one ends late.
  for (const until = performance.now() + app.settling + 5; performance.now() < until; );
  for (const letter of 'hop') app.key({key: letter});
  await shows(/shop/);
});

test('says what a key changed, for someone who cannot see it', async () => {
  // Only a colour moves here.
  const {app, shows} = await start('diff-approval');
  await shows(/Reject/);
  app.start();
  await new Promise(resolve => setTimeout(resolve, 600));
  app.press('right');
  await vi.waitFor(() => expect(app.said()).toBe('Reject'));
  expect(app.said({all: true})).toMatch(/Edit src\/pay\/charge\.ts .*Approve Reject Always/);
  // And here a sign does.
  const list = await start('select');
  await list.shows(/❯/);
  list.app.start();
  await new Promise(resolve => setTimeout(resolve, 200));
  const first = list.app.said({all: true});
  list.app.press('down');
  await vi.waitFor(() => expect(list.app.said()).toMatch(/^\w/));
  expect(first).toContain(list.app.said());
  expect(list.app.said()).not.toMatch(/[❯▀│─]/);
});

test('every theme of the kit is there, and paper is light', () => {
  for (const theme of themes) {
    const side = live.sideOf({theme: theme.name});
    expect(side, theme.name).toBe(theme.name === 'paper' ? 'light' : 'dark');
    expect(live.themeOf({theme: theme.name})[side].accent, theme.name).toEqual(theme[side].accent);
  }
});

test('on a light page a part knows that it is light, so the side of a quiet key can be seen', async () => {
  const {light} = themes.find(({name}) => name === 'paper');
  const {canvas, shows} = await start('confirm', {look: {theme: 'paper'}});
  await shows(/Delete the branch/);
  await vi.waitFor(() => expect(canvas.colors).toContain(light.track[0].toLowerCase()));
});

test('every part can be started', async () => {
  const names = Object.keys(live.parts);
  expect(names.length).toBeGreaterThan(50);
  for (const name of names) {
    const {app, shows} = await start(name);
    await shows(/\S/).catch(() => expect.fail(`${name} shows nothing`));
    await app.stop();
  }
});

test('a deploy that fails is not higher than its picture either, so nothing under it moves', async () => {
  for (const columns of [48, 80]) {
    const heights = new Set();
    const {app, shows} = await start('deploy', {columns, rows: tallest.deploy, options: {pace: 0}, onChange: ({rows}) => heights.add(rows)});
    app.start();
    await shows(/Production/);
    for (const key of ['down', 'enter', 800, 'down', 'down', 'down', 'space', 'enter', 800, 'left', 'enter']) await (typeof key === 'number' ? new Promise(done => setTimeout(done, key)) : app.press(key));
    await shows(/Nothing was deployed/);
    expect(app.text()).toContain('/checkout');
    expect(Array.from(heights)).toEqual([tallest.deploy]);
  }
}, 15_000);

test('the edit on the first page is not higher than its picture on the narrowest phone', async () => {
  const heights = new Set();
  const {shows} = await start('diff-approval', {columns: 40, rows: 21, onChange: ({rows}) => heights.add(rows)});
  await shows(/Always/);
  expect(Array.from(heights)).toEqual([21]);
});

test('the page hears every key a part gets, its own and those of a visitor', async () => {
  const heard = [];
  const {app, shows} = await start('text-input', {still: false, play: [100, ':down', 60_000], onKey: name => heard.push(name)});
  await vi.waitFor(() => expect(heard).toEqual(['down']));
  app.start();
  await shows(/\S/);
  for (const key of ['K', 'a', ' ', 'Backspace', 'ArrowLeft']) app.key({key});
  app.press('ctrl+k');
  await vi.waitFor(() => expect(heard).toEqual(['down', 'K', 'a', 'space', 'backspace', 'left', 'ctrl+k']));
});

test('a part that breaks says so, so the page can show its picture again', async () => {
  const onFail = vi.fn();
  const {app, shows} = await start('text-input', {onFail});
  await shows(/Project name/);
  app.setOptions({label: {not: 'a text'}});
  await vi.waitFor(() => expect(onFail).toHaveBeenCalledOnce());
});

test('stop leaves nothing running', async () => {
  const {app, shows} = await start('spinner', {still: false});
  await shows(/\S/);
  await app.stop();
  const draws = vi.fn();
  const wait = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = draws;
  await new Promise(resolve => setTimeout(resolve, 400));
  globalThis.requestAnimationFrame = wait;
  expect(draws).not.toHaveBeenCalled();
});
