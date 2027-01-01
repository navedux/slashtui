import {keys, openApp, type OpenApp} from '@slashtui/core/testing';
import {afterEach, describe, expect, test} from 'vitest';
import {Deploy} from '../blocks/deploy.js';
import {pointed} from './pointed.js';

process.setMaxListeners(0);
const {down, enter, esc} = keys;
const calm = 750;

async function ended(app: OpenApp) {
  for (let i = 0; i < 100 && !app.ended(); i++) await app.press(50);
  expect(app.ended()).toBe(true);
  return app.text().split('\n').map(row => row.trimEnd()).filter(Boolean);
}
afterEach(() => {
  process.exitCode = undefined;
});

// One after the other: a process has one exit code.
describe('a deploy in a terminal', () => {
  test('to production: two questions, a yes, every step, and where it is now', async () => {
    const app = await openApp(<Deploy pace={0.1} />, {size: [80, 24]});
    await app.press(down, enter, calm, enter, calm);
    expect(pointed(app)).toContain('❯ Not now'); // it starts on the answer that hurts nobody
    await app.press('y', calm, enter);
    const rows = await ended(app);
    expect(rows.map(row => row.replace(/ {2,}/g, '  '))).toEqual([
      '✓ Environment  Production',
      '✓ Checks  Types, Lint, Unit tests',
      '✓ Deploy to production?  Deploy',
      '✓ Check  types  1.2s',
      '✓ Check  lint  600ms',
      '✓ Run  214 unit tests  2.4s',
      '✓ Build  atlas-web  1.6s',
      '✓ Upload  36 files  1.5s',
      '✓ Switch  production to 4.2.1  500ms',
      '  Address  https://atlas.example.com',
      '  Took  7.8s',
    ]);
    expect(process.exitCode).toBe(0);
  });

  test.each([[24, ['✓ Environment  Production', '', '  Checks']], [19, ['✓ Environment  Production', '  Checks']]] as const)('in a window of %i rows the answers and the question stand like this', async (rows, expected) => {
    const app = await openApp(<Deploy pace={0.1} />, {size: [80, rows]});
    await app.press(down, enter, 60);
    expect(app.screen().slice(0, expected.length).map(row => row.replace(/ {2,}\S of \S$/, ''))).toEqual(expected);
    await app.press(calm, enter, 60);
    const at = app.screen().findIndex(row => row.includes('Deploy to production?'));
    expect(app.screen().slice(0, at).map(row => row.trim())).toEqual(['✓ Environment  Production', '✓ Checks  Types, Lint, Unit tests', ...(rows === 24 ? [''] : [])]);
    await app.stop();
  });

  test('not now: nothing runs', async () => {
    const app = await openApp(<Deploy pace={0.1} env="production" checks={['types']} />);
    await app.press(calm, enter);
    const rows = await ended(app);
    expect(rows).toEqual(['✓ Deploy to production?  Not now', '■ Nothing was deployed']);
    expect(process.exitCode).toBe(1);
  });

  test('esc on a question leaves too', async () => {
    const app = await openApp(<Deploy pace={0.1} />);
    await app.press(esc, 60);
    expect((await ended(app)).at(-1)).toBe('■ Nothing was deployed');
    expect(process.exitCode).toBe(1);
  });

  test('a step that fails shows its output, and what never ran', async () => {
    const app = await openApp(<Deploy pace={0.1} env="staging" checks={['browser']} />);
    const text = (await ended(app)).join('\n');
    expect(text).toMatch(/✗ Run {5}browser tests/);
    expect(text).toContain('checkout.spec.ts: the pay button never came');
    expect(text).toMatch(/□ Upload/);
    expect(text).toContain('✗ Nothing was deployed');
    expect(process.exitCode).toBe(1);
  });
});
