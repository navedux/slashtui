// The pages of slashui.dev as HTML. Every one says and shows everything without JavaScript.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {frames, themes} from '../packages/demo/dist/packages/demo/src/themes.js';
import titles from '../apps/docs/titles.json' with {type: 'json'};
import {fillIn, markWidths, themeCode, usualOf} from '../apps/docs/site/code.js';
import {options} from '../registry/examples/options.ts';
import {escape} from './cells.mjs';
import {dial} from './logo.mjs';
import {attribute, codeBlock, colored, copyButton, markdownToHtml, sentence} from './markdown.mjs';
import {addCommand, keyInWords, makeItYours} from './pages.mjs';
import {site} from './registry.mjs';

const root = join(import.meta.dirname, '..');
const source = 'https://github.com/navedux/slashtui';
/** The way to the repository. On a phone the top only has room for its first word, a screen reader says all of it. */
const star = `<a class="star" href="${source}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82a7.6 7.6 0 0 0-4 0c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94l.01 1.49c0 .21-.15.45-.55.38A8 8 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg><span>star<span class="far"> on GitHub</span></span></a>`;

/** The same text in the plainest form, for a title or a description. */
const plain = text => text.replaceAll('`', '').replaceAll(/\[([^\]]+)\]\([^)]+\)/g, '$1');
/** `DiffApproval` as people say it. */
export const nameOf = title => title.replaceAll(/(?<=[a-z])[A-Z]/g, letter => ` ${letter.toLowerCase()}`);

/** Where a page is once it's online. */
export const addressOf = path => `${site}${path}`;
/** Whole sentences, as many as a search result has room for. */
export function inShort(text, most = 160) {
  const [first, ...rest] = plain(text).split(/(?<=[.?!]) (?=[A-Z<])/);
  let short = first;
  for (const next of rest) {
    if (`${short} ${next}`.length > most) break;
    short += ` ${next}`;
  }
  return short;
}
/** Where a page stands, for a search result. */
const trail = (...steps) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [['slashui', '/'], ...steps].map(([name, path], i) => ({'@type': 'ListItem', position: i + 1, name, ...(path ? {item: addressOf(path)} : {})})),
});

// --- pieces ---

const rowsHtml = rows => rows.map(row => `<div>${row || ' '}</div>`).join('');
/** A picture of a terminal, as wide as its columns. */
const still = (rows, columns, width = '') => `<div class="still${width}" style="--columns:${columns}">${rowsHtml(rows)}</div>`;
/** The same at 48 columns for a narrow place and at 80 for the rest. Only one of them shows. */
const stills = (small, normal, [few, many] = [48, 80]) => `${still(small, few, ' small')}${still(normal, many, ' normal')}`;

const typed = new Set(['prompt-box', 'text-input', 'password-input', 'searchable-select', 'command-palette', 'model-selector', 'field', 'wizard']);
const handy = ['left', 'right', 'up', 'down', 'space', 'tab', 'enter', 'esc'];
const keyButton = key => `<button type="button" class="key" data-key="${attribute(key)}">${escape(keyInWords(key))}</button>`;
const hasKeys = part => part.keys.length > 0;
/** The keys that also stand under a part as buttons, for hands without a keyboard. */
const touchKeys = part => handy.filter(key => part.keys.some(({keys}) => keys.includes(key)));
/** How to try a part. A phone has no keyboard for it, so there it's the buttons. */
const hintFor = part =>
  hasKeys(part) ? `<b class="js typed">${typed.has(part.name) ? 'click it and type.' : 'click it, then use the keys.'}</b>${touchKeys(part).length > 0 ? '<b class="js touched">use the keys under it.</b>' : ''}` : '';

/** How many rows a part takes when a visitor answers it another way than its recording does. They are free from the start, so the page never jumps. */
export const tallest = {deploy: 18};
const roomFor = (rows, {screen}) => ({rows, screen: Array.from({length: rows}, (_, i) => screen[i] ?? '')});

const endOf = ({screen}, rows) => ({rows, screen: screen.slice(-rows)});
/** A part that runs. Until it does, and without JavaScript, its fullest moment stands there. */
function demo(part, read, {picture = part.name, name = nameOf(part.title), columns, widths, hold, given, more = ''} = {}) {
  const recorded = read(picture);
  // A window that is held to a number of rows shows the end of a long screen, like a terminal does.
  const fit = hold ? screen => endOf(screen, hold.window) : tallest[part.name] ? screen => roomFor(tallest[part.name], screen) : screen => screen;
  const [small, normal] = [fit(recorded.small), fit(recorded.normal)];
  const isLive = hasKeys(part);
  const role = isLive ? ` role="application" tabindex="0" data-takes-keys aria-label="${name}, running. Its keys work while you are in it, and ${part.name === 'split-pane' ? 'Shift+Tab' : 'Tab'} leaves it."` : ` role="img" aria-label="${name} in a terminal"`;
  const touch = touchKeys(part);
  return `<div class="stage"><div class="demo" data-part="${part.name}" data-rows="${small.rows} ${normal.rows}"${columns ? ` data-columns="${columns}"` : ''}${hold ? ` data-hold="${attribute(JSON.stringify(hold))}"` : ''}${given ? ` data-options="${attribute(JSON.stringify(given))}"` : ''}${more}${role}${columns === 48 ? ' style="--wide:min(100%,432px)"' : ''}>${columns === 48 ? still(small.screen, 48) : stills(small.screen, normal.screen, widths)}</div>${touch.length > 0 ? `<div class="touch js">${touch.map(keyButton).join('')}</div>` : ''}</div>`;
}

/** Choices in a row, with a line under the one that's on. */
const tabs = (name, choices, chosen, label) =>
  `<div class="tabs js" role="radiogroup" aria-label="${attribute(label)}">${choices.map(([value, text = value]) => `<label><input type="radio" name="${name}" value="${attribute(String(value))}"${value === chosen ? ' checked' : ''}><span>${escape(String(text))}</span></label>`).join('')}</div>`;

const copyLine = text => `<div class="copy line"><code>${escape(text)}</code>${copyButton}</div>`;

export const accents = {yellow: '#ffd21f', orange: '#ff7a2f', red: '#ff5a52', pink: '#ff7ac2', violet: '#a98bff', blue: '#5b9dff', cyan: '#3fd3df', green: '#52d98b'};
const swatch = (value, name, color) => `<label><input type="radio" name="accent" value="${value}" aria-label="${name}"${value ? '' : ' checked'}><span style="--color:${color}"></span></label>`;
/** What someone can change about every part at once. */
const look = `<form class="opts js" data-look>
<span>theme</span>${tabs('theme', themes.map(({name}) => [name, name.replace('-', ' ')]), 'slash', 'Theme')}
<span>accent</span><div class="tabs swatches" role="radiogroup" aria-label="Accent">${swatch('', 'the one of the theme', 'var(--own)')}${Object.entries(accents).map(([name, color]) => swatch(color, name, color)).join('')}</div>
<span>frame</span>${tabs('border', frames.map(frame => [frame]), 'none', 'Frame')}
<span>loader</span>${tabs('spinner', [['dots'], ['bars'], ['corner'], ['pulse']], 'dots', 'Loader')}
<span>spacing</span>${tabs('density', [['comfortable'], ['compact']], 'comfortable', 'Spacing')}
</form>`;

/** That look as code. It changes with the choices. */
const lookCode = `<div class="copy"><pre data-theme-code><code>${colored(themeCode({}), 'tsx')}</code></pre>${copyButton}</div>`;

/** A part's own options, from the list the examples take. */
function ownOptions(name) {
  const rows = Object.entries(options[name] ?? {}).map(([option, values]) => {
    const words = nameOf(option).toLowerCase();
    if (typeof values === 'string') return `<label for="option-${option}">${words}</label><input type="text" id="option-${option}" name="${option}" value="${attribute(values)}" maxlength="60" autocomplete="off" spellcheck="false" data-1p-ignore data-lpignore="true">`;
    // The usual one comes first in the list. On the page numbers go up.
    const shown = values.every(value => typeof value === 'number') ? values.toSorted((a, b) => a - b) : values;
    const wordFor = value => (value === true ? 'on' : value === false ? 'off' : String(value));
    return `<span>${words}</span>${tabs(option, shown.map(value => [value, wordFor(value)]), values[0], words)}`;
  });
  return `<form class="opts js" data-own>${rows.join('\n')}\n<span>columns</span>${tabs('columns', [['', 'fit'], [48], [80], [120]], '', 'Columns')}</form>`;
}

const usual = name => usualOf(options[name] ?? {});
/** The line that brings a part in, and the part. With `follows`, it changes with the options on the page. */
function pieceBlock(part, {follows = false} = {}) {
  const code = !part.piece ? part.example.code : follows ? `${part.use}\n\n${part.piece}` : part.piece;
  return codeBlock(fillIn(code, usual(part.name)), 'tsx').replace('<pre>', follows ? `<pre data-use="${attribute(code)}">` : '<pre>');
}

// --- the frame around every page ---

const linkTo = ({name}) => `/docs/${name}`;
const byGroup = parts => Map.groupBy(parts, ({group}) => group);

function finder({parts, guides}) {
  const entry = (one, kind, title) => `<li role="none" data-words="${attribute(`${title} ${kind} ${one.words ?? ''}`.toLowerCase())}"><a role="option" aria-selected="false" id="find-${one.name}" href="${linkTo(one)}"><span>${escape(title)}</span><span>${escape(kind.toLowerCase())}</span></a></li>`;
  return `<dialog class="find" aria-label="Search">
<label><span aria-hidden="true">/</span><input type="search" placeholder="a part or a guide" aria-label="Search parts and guides" role="combobox" aria-expanded="true" aria-controls="found" aria-autocomplete="list" autocomplete="off" spellcheck="false" data-1p-ignore data-lpignore="true"></label>
<ul role="listbox" id="found" aria-label="Parts and guides">${parts.map(part => entry(part, part.group, nameOf(part.title))).join('')}${guides.map(guide => entry(guide, 'Guide', guide.title)).join('')}</ul>
<p role="status"></p>
</dialog>`;
}

/** Before anything is drawn: the theme someone picked last time. */
const early = `<script>{const r=document.documentElement;r.dataset.js='';try{const l=JSON.parse(localStorage.getItem('look'));if(l){r.dataset.theme=l.theme;for(const k in l.colors)r.style.setProperty(k,l.colors[k])}}catch{}}</script>`;

/** Counts visits for the owner. Stores nothing in the browser. The key is public, and only works for slashui.dev. */
const counter = '<script defer src="https://collect.tracwell.app/script.js" data-project-key="tw_live_20f1eddaa8f6497dbaddec761e73e919" data-collection-mode="private" data-respect-do-not-track="true"></script>';

function page(all, {title, description, path, markdown, data, fonts, isHome = false, main}) {
  const about = attribute(plain(description));
  return `<!doctype html>
<html lang="en" data-theme="slash">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${about}">
${path ? `<link rel="canonical" href="${addressOf(path)}">\n<meta property="og:url" content="${addressOf(path)}">\n` : ''}<meta property="og:type" content="website">
<meta property="og:site_name" content="slashui">
<meta property="og:title" content="${attribute(title)}">
<meta property="og:description" content="${about}">
<meta property="og:image" content="${addressOf('/share.png')}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="slashui, a terminal UI library">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg">
${fonts.map(file => `<link rel="preload" href="/fonts/${file}" as="font" type="font/woff2" crossorigin>`).join('\n')}
<link rel="stylesheet" href="/style.css">
${markdown ? `<link rel="alternate" type="text/markdown" href="${markdown}">\n` : ''}${early}
${isHome ? '<link rel="modulepreload" href="/tube.js">\n' : ''}<script type="module" src="/site.js"></script>
${counter}
<noscript><style>.js{display:none!important}</style></noscript>
${data ? `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>\n` : ''}</head>
<body>
<a class="skip" href="#content">Skip to the content</a>
<header class="top">
${isHome ? `<span class="logo">${dial()}</span>` : `<a class="logo" href="/">${dial()}<span>slashui</span></a>`}
<nav aria-label="Site"><a href="/parts">parts <i>[${all.parts.length}]</i></a><a href="/docs/start">guides</a>${star}</nav>
<button type="button" class="js" data-do="theme">theme <i data-theme-name>[slash]</i></button><button type="button" class="js" data-do="find">search <i>[/]</i></button>
</header>
<main id="content" tabindex="-1"${isHome ? '' : ' class="part"'}>
${main}
</main>
<footer>
<span>slashui</span><a href="/parts">parts</a><a href="/docs/start">guides</a><a href="/changelog">changelog</a><a href="/llms.txt">llms.txt</a><button type="button" class="js" data-do="still" aria-pressed="false">stop all motion</button>${star}<a class="last" href="${source}">free and open source, MIT licence</a>
</footer>
${finder(all)}
<p class="sr" role="status"></p>
</body>
</html>
`;
}

/** All pages, with a mark at the one you're on. */
function rail({parts, guides}, here) {
  const entry = (one, title) => `<li><a href="${linkTo(one)}"${one.name === here ? ' aria-current="page"' : ''}>${escape(title)}</a></li>`;
  const group = (title, entries) => `<h2>${escape(title.toLowerCase())}</h2><ul>${entries.join('')}</ul>`;
  return `<nav class="rail list" aria-label="All pages">
${group('Guides', guides.map(guide => entry(guide, guide.title)))}
${Array.from(byGroup(parts), ([title, some]) => group(title, some.map(part => entry(part, nameOf(part.title))))).join('\n')}
</nav>`;
}
const beside = (all, here, main) => `<div class="s">\n${rail(all, here)}\n<article>\n${main.filter(Boolean).join('\n')}\n</article>\n</div>`;

// --- the first page ---

const chapters = [
  {
    id: 'agents',
    title: 'Made for agents',
    text: ['every screen a coding agent needs, from the first prompt to the last test.', '<b>Enter</b> confirms, arrows move, <b>Esc</b> leaves.'],
    parts: [
      ['agent-health', 'health', 'one strip per agent. colour only when something broke.'],
      ['plan-list', 'to-dos', 'what the agent will do, and where it is.'],
      ['prompt-box', 'prompt', 'it grows with the text, and finds files and commands.'],
      ['diff-approval', 'diff', 'an edit that waits for a yes.'],
      ['agent-run', 'run', 'every step on one clock. the slow one stands out.'],
      ['context-meter', 'context', 'what fills the context window, dot by dot.'],
      ['agent-turn', 'whole session', 'the parts above, put together.'],
    ],
  },
  {
    id: 'charts',
    title: 'Charts',
    text: ['real charts, drawn with the characters your terminal already has.', 'no images, no plugins.'],
    parts: [
      ['activity-lanes', 'lanes', 'one line and its lanes, on the same clock.'],
      ['before-after', 'before / after', 'two sets of numbers, back to back.'],
      ['usage-chart', 'usage', 'anything that goes up and down.'],
      ['activity-map', 'a year', 'a square for each day.'],
      ['dot-histogram', 'seats', 'a dot for each seat. hollow ones are free.'],
    ],
  },
  {
    id: 'motion',
    title: 'Motion with a job',
    text: ['each one tells you something: it is working, how far it is, it is done.', 'for people who ask for less motion, it stands still.'],
    parts: [
      ['update-card', 'update', 'a new version. its texture becomes the progress bar.'],
      ['loader', 'loaders', 'five ways to say it is working.'],
      ['dot-title', 'title', 'big lettering for the first second of your app.'],
    ],
  },
  {
    id: 'keys',
    title: 'Keys first',
    text: ['every part works without a mouse.', 'you get the shortcuts, the focus and the way out for free.'],
    parts: [
      ['command-palette', 'palette', 'every command, found by typing. ctrl+k opens it.'],
      ['select', 'picker', 'one choice from a short list.'],
      ['table', 'table', 'rows you can walk through.'],
    ],
  },
];

const say = (text, hint = '') => `<p class="say">${text} ${hint}</p>`;
/** Pieces that take turns. Without JavaScript all of them show. */
const turns = (name, entries, label) =>
  `${tabs(name, entries.map(({value, text}) => [value, text]), entries[0].value, label)}${entries.map(({value, html}, i) => `<div class="turn${i > 0 ? ' later' : ''}" data-turn="${name}" data-value="${attribute(value)}">${html}</div>`).join('\n')}`;

const chapter = ({id, title, text, side}, body) => `<section class="s" id="${id}">\n<div class="rail"><h2>${title}</h2>${text.map(line => `<p>${line}</p>`).join('')}${side ?? ''}</div>\n<div>${body}</div>\n</section>`;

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

/** For people who want whole apps. The answer comes from a program that isn't in this repository. */
const waitlist = `<form class="opts js join" data-waitlist novalidate>
<label for="waitlist-wants">which app do you need?</label>
<input type="text" id="waitlist-wants" name="wants" autocomplete="off" maxlength="300" placeholder="optional">
<label for="waitlist-email">email</label>
<input type="email" id="waitlist-email" name="email" autocomplete="email" maxlength="254" aria-describedby="waitlist-wrong" required>
<div hidden><input type="text" name="leave_empty" tabindex="-1" autocomplete="off"></div>
<p class="wrong" id="waitlist-wrong" role="alert"></p>
<button type="submit" class="hl">join the waitlist</button>
</form>
<p class="say js" data-waitlist-after tabindex="-1">you get one email when it is ready. your address is kept for that, and for nothing else.</p>
<noscript><p class="say">the waitlist needs JavaScript. everything else here works without it.</p></noscript>`;

export function homePage(all, read, fonts) {
  const part = name => all.parts.find(one => one.name === name);
  const toAgent = name => `Read ${site}/llms.txt and add ${name} to this app.`;
  // The parts that say the most in one look. The first one is full from the start and only its choice moves:
  // a session that grows would push everything in it around.
  const looksAround = [2400, ':down', 1100, ':down', 1100, ':up', 1100, ':up'];
  // A browser has the first question up after 0.4 s, and a question takes no key in its first 0.3 s.
  const waiting = {window: 28, settle: 900, play: Array.from({length: 40}, () => looksAround).flat()};
  const best = [
    ['agent-turn', 'session', {hold: waiting, given: {request: 'The payment test fails about one time in five. Find out why.', pace: 0}}],
    ['usage-chart', 'chart'],
    ['diff-approval', 'diff'],
    ['update-card', 'update'],
  ];
  const [[first]] = best;
  /** A line to copy about the part that shows. The script changes the name with it. */
  const aboutShown = line => copyLine(line).replace(first, `<span data-picked>${first}</span>`);
  const chapterOf = one =>
    chapter(one, turns(one.id, one.parts.map(([name, text, line]) => ({value: name, text, html: `${say(line, hintFor(part(name)))}${demo(part(name), read)}${pieceBlock(part(name))}<p class="links"><a href="/docs/${name}">all options of ${nameOf(part(name).title).toLowerCase()}</a></p>`})), one.title));
  const [agents, charts, motion, keys] = chapters;
  const approval = part('diff-approval');

  const main = `<div class="hero">
<div class="tube js" data-nosnippet>
<canvas aria-hidden="true"></canvas>
<form class="js"><input type="text" name="ask" placeholder="type / to see what you can do" role="combobox" aria-label="Type a command, or the name of a part" aria-expanded="false" aria-controls="commands" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" data-1p-ignore data-lpignore="true"><ul class="sr" role="listbox" id="commands" aria-label="Commands and parts"></ul></form>
</div>
<div class="mark" data-nosnippet>${demo(part('dot-title'), read, {picture: 'mark', widths: markWidths, given: {children: 'slashui', texture: 'slashes', height: 16}, more: ' data-fill aria-hidden="true"'})}</div>
<div class="two">
<div>
<div class="lines"><h1><span class="sr">slashui, </span>a <a class="hl" href="#same">terminal</a> UI library</h1><p>ready-made components for <a class="hl" href="#agents">agents</a> <a class="hl" href="#charts">charts</a> <a class="hl" href="#motion">motion</a> <br>built with Ink and React. copy the code <br>and <a class="hl" href="#change">change everything</a></p></div>
<p class="free"><b>free and open source.</b> no account, no key, no Tailwind, no web app.</p>
${turns('start', [{value: 'agent', text: 'agent', html: aboutShown(toAgent(first))}, {value: 'terminal', text: 'terminal', html: aboutShown(`npx slashtui ${first}`)}], 'How to start')}
<p class="links"><a href="/parts">all ${all.parts.length} parts</a><a href="#same">why use it</a><a href="#add">add one</a></p>
</div>
<div class="best">
${turns('hero', best.map(([name, text, more]) => ({value: name, text, html: demo(part(name), read, {columns: 48, ...more})})), 'Part to look at')}
</div>
</div>
</div>

${chapter(
  {id: 'same', title: 'Same edit', text: ['people judge your tool by what they see in the terminal.', 'both of these ask to change the same two lines. one is easier to read, and to answer.']},
  `<p class="say">without slashui</p><pre class="bare">${bare}<span class="cursor"> </span></pre>${say('with slashui', hintFor(approval)).replace('class="say"', 'class="say with"')}${demo(approval, read)}`,
)}

${chapterOf(agents)}

${chapter(
  {id: 'change', title: 'Change everything', text: ['one theme colours every part, and this page.', '<span class="js typed">press <b>T</b> anywhere to try the next one.</span>'], side: ''},
  `${look}${demo(part('agent-turn'), read)}${lookCode}<p class="links"><button type="button" class="js" data-do="shuffle">surprise me</button><a href="/docs/themes">how themes work</a></p>`,
)}

${[charts, motion, keys].map(chapterOf).join('\n\n')}

${chapter(
  {id: 'window', title: 'Any window', text: ['people split their terminal in four. every part drops what matters least and keeps going.', 'make it narrower and see what goes.']},
  `${say('a whole screen, made of the free parts.', '<b class="js">drag the number.</b>')}<div class="ruler js"><u></u><input type="range" min="40" max="112" value="96" aria-label="Width of the window, in columns"><output>96</output></div>${demo(part('app-shell'), read, {more: ' data-ruler data-most="112"'})}`,
)}

${chapter(
  {id: 'add', title: 'Add one', text: ['the code lands in your project. change every line.']},
  `<p class="say">with your agent</p>${copyLine(toAgent('diff-approval'))}<p class="say with">with the command line. it works in any Node project: no Tailwind, no web app, no components.json.</p>${copyLine(addCommand('diff-approval'))}<p class="say with">see them all in your own terminal first. that's slashtui, with a t.</p>${copyLine('npx slashtui')}<p class="links"><a href="/docs/start">get started</a><a href="/docs/coding-agents">how agents use it</a></p>`,
)}

${chapter({id: 'pro', title: 'slashui Pro', text: ['whole terminal apps, made of the free parts.', `not ready yet. the ${all.parts.length} parts stay free.`]}, waitlist)}`;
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

// --- all parts ---

/** What people call it when they look for one, behind its name. */
const called = words => ` <small>/ ${words}</small>`;

export function partsPage(all, read, fonts) {
  const groups = [...byGroup(all.parts).keys()];
  // A whole screen gets the whole width.
  const isScreen = part => part.group === groups[0];
  const card = part => `<article data-kind="${attribute(part.group)}"${isScreen(part) ? ' class="wide"' : ''}><h2><a href="${linkTo(part)}">${nameOf(part.title)}</a></h2><p>${sentence(part.line)}</p>${demo(part, read, isScreen(part) ? {} : {columns: 48})}</article>`;
  const main = `<h1>All parts${called('terminal UI components')}</h1>
<p class="say">${all.parts.length} of them, and each one is running. <b>open one to change its options.</b></p>
${tabs('kind', [['', 'all'], ...groups.map(group => [group, group.toLowerCase()])], '', 'Kind of part')}
<div class="gallery">
${all.parts.map(card).join('\n')}
</div>`;
  return page(all, {title: `All ${all.parts.length} terminal UI components for Ink and React - slashui`, description: `All ${all.parts.length} terminal UI components of slashui, running: agent screens, charts, inputs, tables, loaders and layout. Free to copy and change.`, path: '/parts', data: trail(['Components']), fonts, main});
}

// --- a part ---

function propsHtml(props, ink) {
  const row = ({name, required, type, doc, default: value}) =>
    `<div><dt><code>${name}</code>${required ? '<small>required</small>' : ''}</dt><dd><code>${colored(type, 'ts')}</code>${doc || value ? `<p>${sentence([doc, value && `Default: \`${value}\``].filter(Boolean).join(' '))}</p>` : ''}</dd></div>`;
  return `<dl class="props">${props.map(row).join('')}</dl>${ink ? `<p>And everything Ink's <code>${ink}</code> takes.</p>` : ''}`;
}

const isRow = keys => keys.length > 2 && keys.every((key, i) => key === String(i + 1));
const keysHtml = keys => (isRow(keys) ? `${keyButton('1')} to ${keyButton(String(keys.length))}` : keys.map(keyButton).join(' '));

/** What a program or a CI run gets. Long ones are cut, and say so. */
function logHtml({out, err, code}) {
  const most = 14;
  const stream = (name, text) => {
    const lines = text.replace(/\n$/, '').split('\n');
    const rest = lines.length - most;
    return text && `<figure class="log"><figcaption>${name}</figcaption><pre>${escape(lines.slice(0, most).join('\n'))}${rest > 0 ? `\n<span class="c-muted">… and ${rest} more ${rest === 1 ? 'line' : 'lines'}</span>` : ''}</pre></figure>`;
  };
  if (!out && !err) return '';
  return `<p>What the example writes when nobody is there${code ? `. It leaves with exit code ${code}` : ''}:</p>${stream('stdout', out)}${stream('stderr', err)}`;
}

const promptFor = ({name, title}) => `I'm building a terminal app with React and Ink. Add ${title} with \`${addCommand(name)}\`, then read ${site}/docs/${name}.md. Use only the props it lists. The copied file is mine to edit.`;

export function partPage(part, all, read, fonts) {
  const {name, title, line, more, use, example, script, components, types, keys, log} = part;
  const {states, log: written} = read(name);
  const short = inShort([line, more].filter(Boolean).join(' '));
  // One short sentence says too little on its own.
  const description = short.length < 90 ? `${short} Free to copy and change, for Ink and React.` : short;
  const withProps = components.filter(({props}) => props.length > 0);
  const hint = hintFor(part);
  const main = [
    `<h1>${nameOf(title)}${called(titles[name])}</h1>`,
    `<p class="say">${sentence([line, more].filter(Boolean).join(' '))}</p>`,
    copyLine(addCommand(name)),
    hint && `<p class="say">${hint}</p>`,
    demo(part, read, {more: ' data-main'}),
    ownOptions(name),
    look,
    pieceBlock(part, {follows: true}),
    `<div data-own-look hidden><p class="say with">and the look you picked, for your whole app.</p>${lookCode}</div>`,
    keys.length > 0 && `<h2 id="keys">Keys</h2><p class="js">Press one here, or click the part and use your own.</p><table class="keys"><thead><tr><th scope="col">Key</th><th scope="col">What it does</th></tr></thead><tbody>${keys.map(({keys: some, does}) => `<tr><td>${keysHtml(some)}</td><td>${sentence(does)}</td></tr>`).join('')}</tbody></table>`,
    withProps.length > 0 && '<h2 id="props">Props</h2>',
    ...withProps.map(({name: component, line: what, takes, props, ink}) => {
      const heading = withProps.length > 1 || component !== title ? `<h3><code>${component}${takes.length > 0 ? escape(`<${takes.join(', ')}>`) : ''}</code></h3><p>${sentence(what)}</p>` : '';
      return heading + propsHtml(props, ink);
    }),
    types.length > 0 && `<h3 id="types">Types</h3>${codeBlock(types.map(type => type.code).join('\n\n'), 'ts')}`,
    states.length > 1 && `<h2 id="states">States</h2>${states.map(state => `<figure class="state"><figcaption>${escape(state.title)}</figcaption><div class="demo picture" role="img" aria-label="${attribute(`${nameOf(title)}: ${state.title}`)}">${stills(state.small, state.normal)}</div></figure>`).join('')}`,
    '<h2 id="example">Whole example</h2>',
    script
      ? `<p>${sentence(`Paste it into a file next to \`components\`. The command above puts the rest there, in \`components/slashui/\`.`)}</p>`
      : `<p>${sentence('Paste it into a file next to `components`, or add it with the first command and run it with the second. Everything lands in `components/slashui/`, or in `src/components/slashui/` when there is a `src` folder.')}</p>${copyLine(example.add)}${copyLine(example.run)}`,
    codeBlock(example.code, 'tsx'),
    script && `<h2 id="yours">Put your own work in</h2><p><code>${script.file}</code>: ${sentence(script.line)}</p>${codeBlock(`${use}\n\n${script.types.map(type => type.code).join('\n\n')}`, 'ts')}`,
    `<h2 id="agent">With your coding agent</h2>${copyLine(promptFor(part))}`,
    `<h2 id="log">In a log</h2><p>${sentence(log)} More about <a href="/docs/logs">logs and CI</a>.</p>${logHtml(written)}`,
    `<h2 id="change">Make it yours</h2><ul>${makeItYours(part).map(text => `<li>${sentence(text)}</li>`).join('')}</ul>`,
    `<p class="links"><a href="/docs/${name}.md">this page as Markdown</a></p>`,
  ];
  return page(all, {title: `${nameOf(title)}: ${titles[name]} - slashui`, description, path: linkTo(part), data: trail(['Components', '/parts'], [nameOf(title)]), markdown: `/docs/${name}.md`, fonts, main: beside(all, name, main)});
}

// --- the rest ---

export function guidePage({name, title, line, text}, all, fonts) {
  const rest = text.slice(text.indexOf(line) + line.length);
  const main = [`<h1>${escape(title)}</h1>`, `<p class="say">${sentence(line)}</p>`, markdownToHtml(rest), `<p class="links"><a href="/docs/${name}.md">this page as Markdown</a></p>`];
  return page(all, {title: `${titles[name]} - slashui`, description: inShort(line), path: `/docs/${name}`, data: trail(...(name === 'start' ? [] : [['Guides', linkTo({name: 'start'})]]), [title]), markdown: `/docs/${name}.md`, fonts, main: beside(all, name, main)});
}

export function changelogPage(all, fonts) {
  const [title, ...rest] = readFileSync(join(root, 'CHANGELOG.md'), 'utf8').split('\n');
  return page(all, {title: 'Changelog - slashui', path: '/changelog', data: trail(['Changelog']), description: 'What is new in slashui, version by version, with one line for each part that changed.', fonts, main: beside(all, undefined, [`<h1>${escape(title.replace('# ', ''))}</h1>`, markdownToHtml(rest.join('\n'))])});
}

export const notFound = (all, fonts) =>
  page(all, {title: 'Nothing here - slashui', description: 'There is no page at this address on slashui.dev.', fonts, main: beside(all, undefined, [dial({slash: false}), '<h1>There is no page here</h1>', '<p class="say">The address may have a typing mistake in it. Every part and every guide is in <a href="/parts">all parts</a> and in the search, or start at <a href="/">the first page</a>.</p>'])});
