// Every part in every state on one page per group, from the built code, and as a picture when agent-browser is installed.
//   pnpm shots [group…] [--light] [--width 48] [--color 16] [--look bar]
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, readdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {pageHtml, panelHtml, terminalHtml} from './picture.mjs';

process.env.FORCE_COLOR = '3'; // read once, when Ink loads
const {defineTheme} = await import('../packages/core/dist/src/index.js');
const {openApp} = await import('../packages/core/dist/src/testing/index.js');

const root = resolve(import.meta.dirname, '..');
const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {light: {type: 'boolean'}, width: {type: 'string', default: '80'}, rows: {type: 'string', default: '40'}, look: {type: 'string', default: 'amber'}, color: {type: 'string'}, ascii: {type: 'boolean'}, out: {type: 'string', default: join(root, 'shots')}, columns: {type: 'string', default: '2'}},
});
const looks = {
  amber: undefined,
  quiet: defineTheme({name: 'quiet', dark: {accent: [null, null, 'bold', 'bold']}, light: {accent: [null, null, 'bold', 'bold']}}),
  bar: defineTheme({name: 'bar', border: 'bar'}),
};
const appearance = values.light ? 'light' : 'dark';
const columns = Number(values.width);
const folder = join(root, 'registry/dist/states');
const names = readdirSync(folder).filter(file => file.endsWith('.js') && file !== 'kit.js').map(file => file.slice(0, -3));
const unknown = positionals.filter(name => !names.includes(name));
if (unknown.length > 0) {
  console.error(`No group is called ${unknown.join(' or ')}. There are ${names.join(', ')}.`);
  process.exit(1);
}
mkdirSync(values.out, {recursive: true});
const browser = (...args) => execFileSync('agent-browser', args, {encoding: 'utf8'});
const hasBrowser = spawnSync('agent-browser', ['--version']).status === 0;

for (const name of names.filter(part => positionals.length === 0 || positionals.includes(part))) {
  const {states} = await import(join(folder, `${name}.js`));
  const panels = [];
  // One after the other: a process has only one console.
  for (const [title, {app, press = [], rows = Number(values.rows)}] of Object.entries(states)) {
    const term = await openApp(app, {
      size: [columns, rows],
      theme: looks[values.look],
      appearance,
      color: values.color,
      ascii: values.ascii,
      env: {SLASHTUI_THEME: appearance, COLORTERM: 'truecolor'},
    });
    await term.press(...press, 120);
    panels.push(panelHtml({title, html: terminalHtml(term.emulator, {appearance, cursor: term.bytes().lastIndexOf('\x1b[?25h') > term.bytes().lastIndexOf('\x1b[?25l')}), appearance, columns}));
    await term.stop();
  }
  const variant = [appearance, values.width, values.look, values.color, values.ascii && 'ascii'].filter(Boolean).join('-');
  const file = join(values.out, `${name}-${variant}`);
  writeFileSync(`${file}.html`, pageHtml(panels, {columns: Number(values.columns)}));
  console.log(`${file}.html`);
  if (!hasBrowser) continue;
  browser('open', `file://${file}.html`);
  const [width, height] = browser('eval', '[document.querySelector("main").scrollWidth, document.querySelector("main").scrollHeight].join()').replaceAll('"', '').trim().split(',');
  browser('set', 'viewport', width, height, '2');
  browser('screenshot', `${file}.png`);
  console.log(`${file}.png`);
}
if (hasBrowser) browser('close');
