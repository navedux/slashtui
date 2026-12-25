// One minute in any real terminal: how wide it draws emoji, whether it can stop wrapping,
// and where it leaves the cursor after the window gets narrower.
// Usage: node scripts/probe.mjs [results.json]   It resizes the window and clears the screen, so use a new one.
import {writeFileSync} from 'node:fs';

const out = process.stdout;
const wait = ms => new Promise(done => setTimeout(done, ms));

let typed = '';
process.stdin.setRawMode(true).setEncoding('utf8').on('data', data => {
  typed += data;
});

/** Ask the terminal where its cursor is. Rows and columns start at 1. */
async function cursor() {
  typed = '';
  out.write('\x1b[6n');
  for (let i = 0; i < 100; i++) {
    const at = /\x1b\[(\d+);(\d+)R/.exec(typed);
    if (at) return {row: Number(at[1]), column: Number(at[2])};
    await wait(10);
  }
  return undefined;
}

/** Ask the terminal to change the size of its own window. Many refuse. */
async function resize(columns, rows) {
  out.write(`\x1b[8;${rows};${columns}t`);
  for (let i = 0; i < 100 && (out.columns !== columns || out.rows !== rows); i++) await wait(10);
  await wait(250);
}

const before = {columns: out.columns, rows: out.rows};
await resize(80, 24);
const canResize = out.columns === 80 && out.rows === 24;

const widths = {};
for (const text of ['⚠️', '👩‍💻', '👍🏽', '🇮🇳', '日本', '🚀', '✓', '❯', '╭', '…']) {
  out.write('\r\x1b[K' + text);
  widths[text] = (await cursor())?.column - 1;
}

out.write('\r\x1b[K');
const start = await cursor();
out.write('\x1b[?7l' + 'x'.repeat(out.columns + 5) + '\x1b[?7h');
const canStopWrapping = (await cursor())?.row === start?.row;

// Five full rows that will wrap, the cursor in one of them, and more or fewer lines above.
const narrowing = [];
if (canResize) {
  for (const linesAbove of [0, 6, 30]) {
    for (const [row, column] of [[1, 6], [4, 0], [2, 70]]) {
      for (const columns of [60, 45]) {
        await resize(80, 24);
        out.write('\x1b[2J\x1b[H');
        for (let i = 0; i < linesAbove; i++) out.write(`line ${i}\r\n`);
        const rows = Array.from({length: 5}, (_, i) => String(i + 1).padEnd(79, '-') + '|');
        const goUp = row < 4 ? `\x1b[${4 - row}A` : '';
        out.write(rows.join('\r\n') + goUp + `\x1b[${column + 1}G`);
        const from = await cursor();
        await resize(columns, 24);
        const to = await cursor();
        narrowing.push({linesAbove, row, column, columns, fromRow: from?.row, toRow: to?.row, toColumn: to?.column});
      }
    }
  }
  await resize(before.columns, before.rows);
}

out.write('\x1b[2J\x1b[H');
process.stdin.setRawMode(false).pause();
const {TERM_PROGRAM: terminal, TERM_PROGRAM_VERSION: version} = process.env;
const report = JSON.stringify({terminal, version, canResize, canStopWrapping, widths, narrowing}, null, 1);
if (process.argv[2]) writeFileSync(process.argv[2], report);
else console.log(report);
