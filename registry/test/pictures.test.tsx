import {openApp} from '@slashtui/core/testing';
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, test, vi} from 'vitest';
import {all, asLog, still} from './grid.js';

const file = (part: string, name: string) => `./pictures/${part}/${name.replaceAll(/[^\w]+/g, '-')}.txt`;

// The clock that moves spinners never ticks here, so a busy computer gives the same pictures.
vi.useFakeTimers({toFake: ['setInterval']});

// Plain text a person can read. When one changes on purpose: pnpm vitest run registry/test/pictures.test.tsx -u
describe.concurrent('at 80 columns', () => {
  test.concurrent.for(all)('$part: $name', async ({part, name, state}, {expect}) => {
    const app = await openApp(state.app, {size: [80, state.rows ?? 60]});
    await app.press(...(state.press ?? []), 60);
    const text = still(app.text());
    await app.stop();
    await expect(text).toMatchFileSnapshot(file(part, name));
  });
});

// One after the other: a process has one exit code.
describe('in a log', () => {
  test.for(all)('$part: $name', async ({part, name, state}, {expect}) => {
    const {out, err, code} = await asLog(state);
    expect(out + err).not.toMatch(/\x1b/);
    const text = [out && `stdout:\n${out}`, err && `stderr:\n${err}`, code !== undefined && `exit code ${code}\n`].filter(Boolean).join('\n');
    await expect(text || 'nothing\n').toMatchFileSnapshot(file(part, `${name} in a log`));
  });
});

test('no picture is left over from a state that is gone', () => {
  const drawn = readdirSync(join(import.meta.dirname, 'pictures'), {recursive: true}).filter(path => String(path).endsWith('.txt'));
  const known = all.flatMap(({part, name}) => [name, `${name} in a log`].map(picture => file(part, picture).replace('./pictures/', '')));
  expect(drawn.toSorted()).toEqual(known.toSorted());
});
