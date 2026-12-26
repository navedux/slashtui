import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {afterEach, beforeAll, expect, test, vi} from 'vitest';
import {themes} from '../packages/demo/src/themes.ts';
import {buildLive} from './live.mjs';

// What a browser has and Node hasn't, as far as the engine uses it.
globalThis.window ??= globalThis;
globalThis.requestAnimationFrame ??= draw => setTimeout(draw, 0);
function newCanvas() {
  const colors = new Set();
  const at = new Proxy({}, {
    get: (_, name) => (name === 'measureText' ? () => ({width: 1}) : () => {}),
    set(_, name, value) {
      if (name === 'fillStyle') colors.add(value);
      return true;
    },
  });
  return {width: 0, height: 0, style: {}, colors, getContext: () => at};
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

test('every theme of the kit is there, and paper is light', () => {
  for (const {name} of themes) expect(live.themeOf({theme: name}).dark.accent, name).toEqual(name === 'paper' ? themes.find(theme => theme.name === name).light.accent : themes.find(theme => theme.name === name).dark.accent);
  expect(live.themeOf({theme: 'paper'}).window.dark.background).toBe(themes.find(({name}) => name === 'paper').window.light.background);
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
