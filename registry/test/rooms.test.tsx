import {openApp} from '@slashtui/core/testing';
import {expect, test} from 'vitest';
import {AppShell} from '../ui/app-shell.js';
import {Box} from '../ui/box.js';
import {DiffApproval} from '../ui/diff-approval.js';
import {Text} from '../ui/text.js';
import {crooked} from './grid.js';

const patch = `@@ -1,12 +1,12 @@\n${Array.from({length: 12}, (_, i) => `-old line ${i}\n+new line ${i}`).join('\n')}`;

test('a card in a low box keeps its choices', async () => {
  const app = await openApp(<Box border="rounded" height={12}><DiffApproval filename="charge.ts" patch={patch} onDecision={() => {}} /></Box>, {size: [80, 40]});
  expect(app.text()).toContain('Approve');
  expect(app.text()).toContain('Reject');
  expect(app.rows()).toHaveLength(12);
  expect(crooked(app.rows())).toEqual([]);
  await app.stop();
});

test('an app that fills its window fills a box too', async () => {
  const app = await openApp(<Box border="rounded" height={14}><AppShell header={<Text>top</Text>} status={<Text>bottom</Text>}><Text>middle</Text></AppShell></Box>, {size: [60, 40]});
  const rows = app.screen().slice(0, 14);
  expect(rows[1]).toMatch(/^│ top +│$/);
  expect(rows[12]).toMatch(/^│ bottom +│$/);
  expect(rows[13]).toMatch(/^╰─+╯$/);
  await app.stop();
});
