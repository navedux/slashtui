// The picture a link to slashui.dev shows when someone shares it: apps/docs/site/share.png. Needs agent-browser.
//   pnpm share
import {execFile} from 'node:child_process';
import {mkdtempSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {dial} from './logo.mjs';
import {buildSite, serve} from './site.mjs';

const root = join(import.meta.dirname, '..');
const folder = mkdtempSync(join(tmpdir(), 'slashui-share-'));
const {parts} = buildSite(folder);
const rows = (name, from, to) => JSON.parse(readFileSync(join(root, `apps/docs/clips/${name}.json`), 'utf8')).normal.screen.slice(from, to).map(row => `<div>${row || ' '}</div>`).join('');

writeFileSync(
  join(folder, 'share.html'),
  `<!doctype html><html lang="en" data-theme="slash"><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>
body { position: relative; width: 1200px; height: 630px; overflow: hidden; }
.mark { position: absolute; left: 56px; top: 56px; width: 1088px; container-type: inline-size; overflow: hidden; }
.mark .still { display: block; width: max-content; margin-left: calc(-200cqw / 132); }
.dial { position: absolute; right: 56px; bottom: 56px; height: 132px; }
.words { position: absolute; left: 56px; bottom: 52px; font-size: 40px; line-height: 1.5; }
/* A word on the slash's shape. */
.words b { display: inline-block; margin: 0 -3px; padding: 0 13px; background: var(--accentBand); clip-path: var(--slant); color: var(--onAccent); font-weight: 500; line-height: 1.32; letter-spacing: 0.03em; text-transform: uppercase; }
.words p + p { color: var(--muted); font-size: 26px; }
</style>${dial()}<div class="mark"><div class="still">${rows('mark')}</div></div>
<div class="words"><p>terminal UI components for <b>agents</b></p><p>${parts.length} of them, for Ink and React. free and open source.</p></div></html>`,
);
const site = await serve(folder, 0);
// Not the kind that blocks, or the page could never answer.
const browser = (...args) => promisify(execFile)('agent-browser', args);
await browser('set', 'viewport', '1200', '630', '1');
await browser('open', `${site.url}/share.html`);
await browser('eval', 'document.fonts.ready.then(() => 1)');
await browser('screenshot', join(root, 'apps/docs/site/share.png'));
site.close();
console.log('apps/docs/site/share.png');
process.exit();
