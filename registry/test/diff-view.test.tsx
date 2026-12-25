import {textWidth} from '@slashtui/core';
import {openApp, runAsLog} from '@slashtui/core/testing';
import {expect, test} from 'vitest';
import {DiffView} from '../ui/diff-view.js';

const before = Array.from({length: 40}, (_, i) => `line ${i + 1}`);
const after = before.flatMap((line, i) => (i === 9 ? ['line ten', 'and one more'] : i === 29 ? [] : [line]));
const change = {filename: 'notes.txt', before: before.join('\n'), after: after.join('\n')};

test('side by side when it is wide: what was there on the left, what comes on the right', async () => {
  const app = await openApp(<DiffView {...change} mode="split" />, {size: [120, 60]});
  const rows = app.rows();
  await app.stop();
  const at = rows[2]!.indexOf('│');
  expect(at).toBeGreaterThan(55);
  const sides = (row: string) => [row.slice(0, at).trim().replaceAll(/\s+/g, ' '), row.slice(at + 1).trim().replaceAll(/\s+/g, ' ')];
  const find = (words: string) => sides(rows.find(row => row.includes(words))!);
  expect(find('line ten')).toEqual(['10 - line 10', '10 + line ten']);
  expect(find('and one more')).toEqual(['', '11 + and one more']);
  // The numbers of both files, also after lines were added.
  expect(find('line 12')).toEqual(['12 line 12', '13 line 12']);
  expect(find('line 30')).toEqual(['30 - line 30', '']);
  expect(find('line 31')).toEqual(['31 line 31', '31 line 31']);
  expect(rows.filter(row => textWidth(row) > 118)).toEqual([]);
});

test('and one under the other when it is not', async () => {
  const app = await openApp(<DiffView {...change} mode="split" />, {size: [100, 60]});
  expect(app.text()).not.toContain('│');
  expect(app.text()).toMatch(/10 - line 10 *\n +10 \+ line ten/);
  await app.stop();
});

test('long unchanged parts fold, unless you want to see everything', async () => {
  const folded = await openApp(<DiffView {...change} />, {size: [80, 60]});
  expect(folded.text()).toContain('⋯ 6 unchanged lines');
  expect(folded.text()).not.toContain('line 20');
  await folded.stop();
  const whole = await openApp(<DiffView {...change} collapseUnchanged={false} />, {size: [80, 60]});
  expect(whole.text()).not.toContain('unchanged');
  for (const line of after) expect(whole.text()).toContain(line);
  await whole.stop();
});

test('a log gets a normal diff, on stdout', async () => {
  const {out, err} = await runAsLog(<DiffView {...change} mode="split" />);
  expect(err).toBe('');
  expect(out).toMatch(/^Edit notes\.txt \(\+2 -2\)\n/);
  expect(out).toContain('\n-line 10\n+line ten\n+and one more\n line 11\n');
});
