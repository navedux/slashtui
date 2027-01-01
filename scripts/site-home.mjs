// The first page of slashui.dev: the screen, and under it one instrument for each thing the kit can do. In every one of them runs one of the parts.
import {spinners} from '../packages/core/dist/src/index.js';
import {frames, themes} from '../packages/demo/dist/packages/demo/src/themes.js';
import {markWidths} from '../apps/docs/site/code.js';
import {escape} from './cells.mjs';
import {attribute} from './markdown.mjs';
import {addCommand} from './pages.mjs';
import {site} from './registry.mjs';
import {accents, addressOf, copyLine, demo, hintFor, lookCode, nameOf, octocat, page, pieceBlock, source, still, swatch, tabs} from './site-pages.mjs';

const round = number => Math.round(number * 10) / 10;

// --- the sheet everything is drawn on ---

const sheet = (id, body) => `<section class="s" id="${id}">
${body}
</section>`;
/** The first line says it, the rest adds to it. */
const head = (title, [first, ...rest], more = '') => `<div class="head${more}"><h2>${title}</h2><p><b>${first}</b>${rest.map(line => ` ${line}`).join('')}</p></div>`;
/** Light falls on the page in slashes. Only for the eye. */
const light = kind => `<canvas class="light js" data-light="${kind}" aria-hidden="true"></canvas>`;

const hint = part => {
  const text = hintFor(part);
  return text && `<p class="try">${text}<b class="has">you have the keys. esc leaves.</b></p>`;
};
/** What it is, and how to try it. */
const foot = (part, line, more = hint(part)) => `<div class="foot"><p><a href="/docs/${part.name}">${nameOf(part.title).toLowerCase()}</a> ${line}</p>${more}</div>`;
/** A part on its stand. It's lit while the part runs, and its marks close in on whoever has the keys. */
const bay = inside => `<div class="bay"><i class="lamp"></i>${inside}</div>`;

/** A part that is as wide as its cell. */
const fit = ' data-fit';

// --- same edit ---

/** Where the light rests, in thousandths of the way. Both sides can be read from there. */
const rest = 503;
/** What git asks today, in git's own colours. */
const bare = escape(`--- a/src/pay/charge.ts
+++ b/src/pay/charge.ts
@@ -1,5 +1,5 @@
-export async function charge(cart) {
+export async function charge(cart, tries = 1) {
   const res = await post('/pay', cart);
-  if (!res.ok) return charge(cart);
+  if (!res.ok && tries > 0) return charge(cart, tries - 1);
   return res.json();
 }
Apply this hunk to src/pay/charge.ts [y,n,q,a,d,s,e,p,?]? `).replaceAll(/^(@@|[-+])(?!--|\+\+).*$/gm, (line, sign) => `<span class="c-${{'-': 'danger', '+': 'success'}[sign] ?? 'info'}">${line}</span>`);

// --- made for agents ---

const desk = [
  ['agent-health', 'health', 'one strip per agent. colour only when something broke.'],
  ['plan-list', 'to-dos', 'what the agent will do, and where it is.'],
  ['prompt-box', 'prompt', 'grows as you type. finds files and commands.'],
  ['diff-approval', 'diff', 'an edit that waits for a yes.'],
  ['agent-run', 'run', 'every step on one clock. the slow one stands out.'],
  ['context-meter', 'context', 'what fills the context window, dot by dot.'],
  ['agent-turn', 'whole session', 'the parts above, put together.'],
];
/** The line from a switch to the part. The outer ones turn by 45 degrees on their way, like on a board. */
const wire = bend => {
  const path = bend === 'down' ? 'M.5 56V0' : `M0 ${bend === 0 ? 34.5 : bend > 0 ? 0.5 : 68.5}H10L${bend === 0 ? 10 : 78} 34.5H88`;
  const size = bend === 'down' ? '1 56' : '88 69';
  return `<svg class="wire" viewBox="0 0 ${size}" aria-hidden="true"><path d="${path}" pathLength="100"/><path class="pulse" d="${path}" pathLength="100"/></svg>`;
};
const bends = [1, 0, -1, 1, 0, -1, 'down'];

/** Pieces that take turns. Without JavaScript all of them show. */
const turns = (name, entries) => entries.map(([value, html], i) => `<div class="turn${i > 0 ? ' later' : ''}" data-turn="${name}" data-value="${value}">${html}</div>`).join('\n');

// --- change everything ---

const middle = 320;
/** A point on the dial, `turn` degrees clockwise from the top. */
const on = (radius, turn) => `${round(middle + radius * Math.sin((turn * Math.PI) / 180))} ${round(middle - radius * Math.cos((turn * Math.PI) / 180))}`;
const arc = (radius, from, to) => `M${on(radius, from)}A${radius} ${radius} 0 0 ${to > from ? 1 : 0} ${on(radius, to)}`;
const plate = (inner, outer, from, to) => `${arc(outer, from, to)}L${on(inner, to)}A${inner} ${inner} 0 0 0 ${on(inner, from)}Z`;
/** The themes stand around the dial. The first one is where the slash of the logo points. */
const turnOf = i => 45 + (i * 360) / themes.length;
const half = 180 / themes.length - 0.6;
const spoken = name => name.replace('-', ' ');
function themePlate({name}, i) {
  const turn = turnOf(i);
  // In the lower half the words would stand on their heads, so there they run the other way.
  const isLow = turn % 360 > 90 && turn % 360 < 270;
  const marks = ['accent', 'success', 'warning', 'danger', 'info'].map((role, at) => {
    const place = turn + (at - 2) * 4.4;
    return `<path class="c-${role}" d="M-3.4 9L3.4 -9" transform="translate(${on(241, place)}) rotate(${round(place)})"/>`;
  });
  return `<label data-theme="${name}" data-turned="${turn}"><input type="radio" name="theme" value="${name}" aria-label="${spoken(name)}"${i === 0 ? ' checked' : ''}><svg viewBox="0 0 640 640" aria-hidden="true"><path class="plate" d="${plate(212, 300, turn - half, turn + half)}"/><path class="rim" d="${arc(300, turn - half, turn + half)}"/><path class="inner" d="${arc(212, turn - half, turn + half)}"/><path class="line" id="arc-${name}" d="${isLow ? arc(280, turn + half, turn - half) : arc(271, turn - half, turn + half)}"/><text><textPath href="#arc-${name}" startOffset="50%">${spoken(name)}</textPath></text><g class="marks">${marks.join('')}</g></svg></label>`;
}
/** What a scale has around it: a short line for each step, and a longer one every now and then. */
const scale = (radius, steps, every) => `<path d="${Array.from({length: steps}, (_, i) => `M${on(radius, (i * 360) / steps)}L${on(radius + (i % every === 0 ? 10 : 5), (i * 360) / steps)}`).join('')}"/>`;
const ring = `<div class="ring js" role="radiogroup" aria-label="Theme">
<svg class="scale" viewBox="0 0 640 640" aria-hidden="true">${scale(306, 120, 12)}<circle cx="320" cy="320" r="204"/><circle class="faint" cx="320" cy="320" r="150"/></svg>
${themes.map(themePlate).join('\n')}
<div class="needle" aria-hidden="true"><i></i></div></div>`;

const roles = ['text', 'accent', 'success', 'warning', 'danger', 'info'];
/** The chosen theme in numbers. The script fills them in. */
const readout = `<div class="readout js"><p class="theme"><b data-theme-name>[slash]</b></p><dl>${roles.map(role => `<div><dt><i class="c-${role}" style="${role === 'text' ? 'color:var(--text)' : ''}"></i>${role}</dt><dd data-color="${role}"></dd></div>`).join('')}</dl></div>`;

const corners = {none: '··\n··', rounded: '╭─╮\n╰─╯', single: '┌─┐\n└─┘', double: '╔═╗\n╚═╝', bold: '┏━┓\n┗━┛', bar: '▌  \n▌  '};
const option = (name, value, picture, isOn) => `<label><input type="radio" name="${name}" value="${value}"${isOn ? ' checked' : ''}><span class="picture" aria-hidden="true">${picture}</span><span>${value}</span></label>`;
/** A busy sign that runs: its frames one under the other, and a window as high as one of them. */
const reel = frames => `<i class="reel" style="--frames:${frames.length}"><i>${frames.join('\n')}</i></i>`;
const cell = (title, options, more = '') => `<fieldset class="cell"><legend>${title}</legend><div class="picks${more}">${options}</div></fieldset>`;
const deck = `<div class="deck js" data-look>
${cell('accent', [swatch('', 'the one of the theme', 'var(--own)'), ...Object.entries(accents).map(([name, color]) => swatch(color, name, color))].join(''), ' swatches')}
${cell('frame', frames.map((frame, i) => option('border', frame, corners[frame], i === 0)).join(''), ' by-three')}
${cell('loader', Object.entries(spinners).map(([name, {frames: some}], i) => option('spinner', name, reel(some), i === 0)).join(''), ' by-two')}
${cell('spacing', [option('density', 'comfortable', '━━━━━\n\n━━━━━\n\n━━━━━', true), option('density', 'compact', '━━━━━\n━━━━━\n━━━━━', false)].join(''), ' tall')}
</div>`;

// --- motion ---

/** The five looks of the loader, each with something an agent would say, and how it stands still. */
const waits = [
  ['shimmer', 'Thinking', '<span class="c-subtle">Thinking</span>'],
  ['slashes', 'Reading the code', '<span class="c-accent">╱╱╱╱</span><span class="c-track">╱╱╱╱╱╱╱╱</span>  Reading the code'],
  ['hexagon', 'Running the tests', '<span class="c-success">⬢</span> Running the tests...'],
  ['bars', 'Waiting for the server', '<span class="c-info">▃▆▅▂</span>  Waiting for the server'],
  ['spinner', 'Writing the summary', '<span class="c-accent">⠹</span> Writing the summary'],
];
const waiting = (part, [kind, label, picture]) => {
  const still = {rows: 1, screen: [`  ${picture}`]};
  return demo(part, () => ({small: still, normal: still}), {name: `loader, ${kind},`, more: fit, given: {kind, label}});
};

// --- keys first ---

const keyRows = [
  ['esc', ...'1234567890-=', 'delete'],
  ['tab', ...'qwertyuiop[]\\'],
  ['caps', ...`asdfghjkl;'`, 'enter'],
  ['shift', ...'zxcvbnm,./', 'up', '?'],
  ['ctrl', 'alt', 'space', 'left', 'down', 'right'],
];
const wide = {delete: 2, tab: 1.5, '\\': 1.5, caps: 1.75, enter: 2.25, shift: 2.25, ctrl: 2, alt: 2, space: 7};
const signs = {up: '↑', down: '↓', left: '←', right: '→', enter: '↵', space: ''};
/** These only change what another key does. */
const held = new Set(['caps', 'shift', 'ctrl', 'alt']);
/** A keyboard that shows what the part hears. A mouse can press it, and it's only a picture for everyone else: the keys themselves are under their fingers. */
const board = `<div class="board js" aria-hidden="true">${keyRows.map(row => `<div>${row.map(key => `<button type="button" tabindex="-1" class="cap" data-cap="${attribute(key)}"${held.has(key) ? '' : ` data-key="${attribute(key === 'delete' ? 'backspace' : key)}"`} style="--w:${wide[key] ?? 1}"><i>${escape(signs[key] ?? key)}</i></button>`).join('')}</div>`).join('')}</div>`;

// --- any window ---

const [least, most, usual] = [40, 120, 96];
/** The window as on a drawing: how wide it is stands over it, and under it a scale with a line for each column. */
const edge = (part, read) => `<div class="bay edge">
<p class="measure js" aria-hidden="true"><span>[ <output>${usual}</output> columns ]</span></p><i class="lamp"></i>
${demo(part, read, {more: ` data-most="${most}"`})}
<input type="range" class="js" name="edge" min="${least}" max="${most}" value="${usual}" aria-label="Width of the window, in columns">
<div class="rule js" aria-hidden="true">${[40, 60, 80, 100, 120].map(at => `<span style="--at:${at}">${at}</span>`).join('')}</div>
</div>`;

// --- slashui Pro ---

/** One screen, taken apart: the rows of it that belong together, each on a sheet of its own. */
const sheets = [
  ['tabs', 0, 2],
  ['usage chart', 3, 9],
  ['table', 10, 14],
  ['status bar', 16, 17],
];
const apart = ({normal}) => `<div class="apart" aria-hidden="true" data-nosnippet><div class="stack" style="--rows:${normal.rows}"><div class="sheet"></div>${sheets.map(([name, from, to], i) => `<div class="sheet" style="--i:${sheets.length - i};--from:${from};--high:${to - from}"><span>${name}</span>${still(normal.screen.slice(from, to), 80)}</div>`).join('')}</div></div>`;

/** For people who want whole apps. The answer comes from a program that isn't in this repository. */
const waitlist = `<form class="opts js join" data-waitlist novalidate>
<label for="waitlist-wants">which app do you need?</label>
<input type="text" id="waitlist-wants" name="wants" autocomplete="off" maxlength="300" placeholder="optional">
<label for="waitlist-email">email</label>
<input type="email" id="waitlist-email" name="email" autocomplete="email" maxlength="254" aria-describedby="waitlist-wrong" required>
<div hidden><input type="text" name="leave_empty" tabindex="-1" autocomplete="off"></div>
<p class="wrong" id="waitlist-wrong" role="alert"></p>
<button type="submit" class="hl" disabled>join the waitlist</button>
</form>
<p class="say js" data-waitlist-after tabindex="-1">you get one email when it is ready. your address is kept for that, and for nothing else.</p>
<noscript><p class="say">the waitlist needs JavaScript. everything else here works without it.</p></noscript>`;

export function homePage(all, read, fonts) {
  const part = name => all.parts.find(one => one.name === name);
  const toAgent = name => `Read ${site}/llms.txt and add ${name} to this app.`;
  // The part that says the most in one look. It's full from the start and only its choice moves:
  // a session that grows would push everything in it around.
  // A browser has the first question up after 0.4 s, and a question takes no key in its first 0.3 s.
  const asking = (window, next, back) => ({
    hold: {window, settle: 900, play: Array.from({length: 40}, () => [2400, next, 1100, next, 1100, back, 1100, back]).flat()},
    given: {request: 'The payment test fails about one time in five. Find out why.', pace: 0},
  });
  const approval = part('diff-approval');
  const show = (name, line, more) => bay(`${demo(part(name), read, {more: fit, ...more})}${foot(part(name), line)}`);
  const inTurn = (name, entries, more = {}) => bay(turns(name, entries.map(([one, line]) => [one, `${demo(part(one), read, {more: fit, ...more[one]})}${foot(part(one), line)}`])));

  const main = `<div class="hero">
<div class="tube js" data-nosnippet>
<canvas aria-hidden="true"></canvas>
<form class="js"><input type="text" name="ask" placeholder="type / to see what you can do" role="combobox" aria-label="Type a command, or the name of a part" aria-expanded="false" aria-controls="commands" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" data-1p-ignore data-lpignore="true"><ul class="sr" role="listbox" id="commands" aria-label="Commands and parts"></ul></form>
</div>
<div class="mark" data-nosnippet>${demo(part('dot-title'), read, {picture: 'mark', widths: markWidths, given: {children: 'slashui', texture: 'slashes', height: 16}, more: ' data-fill aria-hidden="true"'})}</div>
<div class="two">
<div>
<h1><span class="sr">slashui, </span>a terminal UI library for Ink and React.</h1>
<p>${all.parts.length} parts for agents, charts and motion. copy the code and change everything. free and open source, no account.</p>
<div class="go"><a class="hl" href="${source}">${octocat}<span>star on GitHub</span></a>${copyLine('npx slashtui')}</div>
</div>
<div>${bay(`${demo(part('agent-turn'), read, {columns: 48, ...asking(26, ':down', ':up')})}<div class="foot">${hint(part('agent-turn'))}</div>`)}</div>
</div>
</div>

${sheet('same', `${head('Same edit', ['people judge your tool by what they see in the terminal.', 'both of these ask to change the same two lines. one is easier to read, and to answer.'])}
<div class="scan" style="--at:${rest / 1000}">${light('scan')}
<div class="raw"><p class="tag">without slashui</p><pre class="bare">${bare}<span class="cursor"> </span></pre></div>
<div class="beam" aria-hidden="true"><i></i></div>
<div class="out"><p class="tag">with slashui ${hintFor(approval)}</p>${demo(approval, read, {more: fit, atLeast: 21})}</div>
<input type="range" class="js" min="0" max="1000" value="${rest}" aria-label="Where the light stands: without slashui on its left, with slashui on its right">
</div>`)}

${sheet('agents', `${head('Made for agents', ['every screen a coding agent needs, from the first prompt to the last test.', 'Enter confirms, arrows move, Esc leaves.'], ' mid')}
<div class="desk">${light('desk')}
<div class="switches js" role="radiogroup" aria-label="Made for agents">${desk.map(([name, text], i) => `<label><input type="radio" name="agents" value="${name}"${i === 0 ? ' checked' : ''}><span>${text}</span>${wire(bends[i])}</label>`).join('')}</div>
${inTurn('agents', desk.map(([name, , line]) => [name, line]), {'agent-turn': {hold: {window: 20}}})}
</div>`)}

${sheet('change', `<div class="turner" data-look>${light('ring')}${head('Change everything', ['one theme colours every part<span class="js">, and this page</span>.', '<span class="js">turn the slash. <span class="typed">or press T, anywhere.</span></span>'])}
<p class="links"><button type="button" class="js" data-do="shuffle">surprise me</button><a href="/docs/themes">how themes work</a></p>
${ring}
${readout}</div>
${deck}
<div class="result">${show('agent-turn', 'in the look you picked.', asking(24, ':right', ':left'))}</div>
<div class="pair cells"><div class="cell"><p><b>the look you picked, as code.</b> put it in once, and every part in your app has it.</p></div><div class="cell">${lookCode}</div></div>`)}

${sheet('charts', `<div class="wall cells">
<div class="cell">${light('wall')}${head('Charts and motion', ['both are made of the characters your terminal already has.', 'no images, no plugins. for people who ask for less motion, it all stands still.'])}</div>
<div class="cell big">${show('activity-lanes', 'one line and its lanes, on the same clock.')}</div>
<div class="cell half">${show('before-after', 'two sets of numbers, back to back.')}</div>
<div class="cell half">${show('usage-chart', 'anything that goes up and down.')}</div>
<div class="cell big">${show('activity-map', 'a square for each day of the year.')}</div>
<div class="cell">${show('dot-histogram', 'a dot for each seat.')}</div>
<div class="cell" id="motion">${bay(`<div class="waits">${waits.map(wait => waiting(part('loader'), wait)).join('\n')}</div>${foot(part('loader'), 'five ways to say it is working.')}`)}</div>
<div class="cell">${show('update-card', 'its texture becomes the progress bar.')}</div>
<div class="cell">${show('dot-title', 'for the first second of your app.')}</div>
</div>`)}

${sheet('keys', `${head('Keys first', ['every part works without a mouse.', 'you get the shortcuts, the focus and the way out for free.'], ' mid')}
<div class="hands">${light('keys')}
${tabs('keys', [['command-palette', 'palette'], ['select', 'picker'], ['table', 'table']], 'command-palette', 'Keys first')}
${inTurn('keys', [['command-palette', 'every command. ctrl+k opens it.'], ['select', 'one choice from a short list.'], ['table', 'rows you can walk through.']])}
${board}
</div>`)}

${sheet('window', `${head('Any window', ['people split their terminal in four. every part drops what matters least and keeps going.', '<span class="js">make it narrower and see what goes.</span>'])}
<div class="plan">${light('window')}
${edge(part('app-shell'), read)}
${foot(part('app-shell'), 'a whole screen, made of the free parts.', '<p class="js try"><b>pull its right edge.</b></p>')}
</div>`)}

${sheet('add', `${head('Add one', ['the code lands in your project. change every line.', 'it works in any Node project: no Tailwind, no web app, no components.json.'])}
<div class="ways cells">
${[
    ['with your agent', 'it reads the docs, adds the part and puts it to work.', toAgent('diff-approval'), '/docs/coding-agents', 'how agents use it'],
    ['with the command line', 'one command for each part. the file is yours from then on.', addCommand('diff-approval'), '/docs/start', 'get started'],
    ['see them all first', "every part, in your terminal. that's slashtui, with a t.", 'npx slashtui', '/parts', `all ${all.parts.length} parts`],
  ].map(([title, line, command, path, more]) => `<div class="cell"><div><h3>${title}</h3><p>${line}</p></div>${copyLine(command)}<p class="links"><a href="${path}">${more}</a></p></div>`).join('\n')}
</div>
<div class="pair cells"><div class="cell"><p><b>what you write.</b> the part itself is a file next to it, under 180 lines, and yours to edit.</p></div><div class="cell">${pieceBlock(approval)}</div></div>`)}

${sheet('pro', `<div class="app">${light('pro')}
${apart(read('app-shell'))}
<div class="ask">${head('slashui Pro', ['whole terminal apps, made of the free parts.', `not ready yet. the ${all.parts.length} parts stay free.`])}${waitlist}</div>
</div>`)}`;
  const description = `${all.parts.length} free, open source terminal UI components for coding agents and command line tools. Built with Ink, React and TypeScript. Copy one, change everything.`;
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {'@type': 'WebSite', name: 'slashui', alternateName: ['slashtui', 'slashui.dev'], url: addressOf('/')},
      {'@type': 'SoftwareApplication', name: 'slashui', description, url: addressOf('/'), image: addressOf('/share.png'), applicationCategory: 'DeveloperApplication', operatingSystem: 'macOS, Linux, Windows', license: 'https://opensource.org/license/mit', isAccessibleForFree: true, offers: {'@type': 'Offer', price: 0, priceCurrency: 'USD'}},
    ],
  };
  return page(all, {title: 'slashui: terminal UI components for React and Ink', description, path: '/', data, fonts, isHome: true, main});
}
