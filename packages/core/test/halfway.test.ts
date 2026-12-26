import {expect, test} from 'vitest';
import {LiveArea} from '../src/terminal/live-area.js';
import {makeTerm} from '../src/testing/index.js';

const rows = (mark: string) => Array.from({length: 12}, (_, i) => (i === 4 ? `${mark} Run  pnpm test` : `row ${i} ${'.'.repeat(30)}`));

// Not every terminal waits for the end of a redraw before it shows it. Whatever didn't change has to stay there meanwhile.
test.each([['below the shell', 'text'], ['in full screen', undefined]] as const)('a redraw that is caught halfway has no holes, %s', async (_where, rule) => {
  let written = '';
  const terminal = {columns: 80, rows: 24, isTTY: true, write: (data: string) => { written += data; }};
  const area = new LiveArea(terminal as never, terminal as never, rule, () => terminal.columns);
  const draw = (frame: string[]) => {
    written = '';
    for (const part of ['\x1b[?2026h', frame.join('\n'), '\x1b[?2026l']) area.stdout.write(part);
    return written;
  };
  const [before, after] = [rows('⠋'), rows('⠙')];
  const [first, second] = [draw(before), draw(after)];
  area.close();
  for (let cut = 0; cut <= second.length; cut += 5) {
    const term = makeTerm(80, 24);
    term.stdout.write(first + second.slice(0, cut));
    await term.settle(0);
    const missing = term.screen().slice(0, 12).filter((row, i) => row !== before[i] && row !== after[i]);
    expect(missing.length, `rows missing after ${cut} of ${second.length} characters`).toBeLessThanOrEqual(1); // the one that's being written
  }
});
