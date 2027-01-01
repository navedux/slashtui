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
export const source = 'https://github.com/navedux/slashtui';
export const octocat = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0c4.42 0 8 3.58 8 8a8.01 8.01 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82a7.6 7.6 0 0 0-4 0c-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94l.01 1.49c0 .21-.15.45-.55.38A8 8 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>';
const starSign = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .8l2.2 4.7 5.1.7-3.7 3.5.9 5.1L8 12.3l-4.5 2.5.9-5.1L.7 6.2l5.1-.7z"/></svg>';
/** The way to the repository. On a phone the bar only has room for the sign and the number, a screen reader says all of it. */
const star = (more = '') => `<a class="hl star" href="${source}">${octocat}<span class="far">star on GitHub</span>${more}</a>`;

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
export const still = (rows, columns, width = '') => `<div class="still${width}" style="--columns:${columns}">${rowsHtml(rows)}</div>`;
/** The same at 48 columns for a narrow place and at 80 for the rest. Only one of them shows. */
const stills = (small, normal, [few, many] = [48, 80]) => `${still(small, few, ' small')}${still(normal, many, ' normal')}`;

const typed = new Set(['prompt-box', 'text-input', 'password-input', 'searchable-select', 'command-palette', 'model-selector', 'field', 'wizard']);
const handy = ['left', 'right', 'up', 'down', 'space', 'tab', 'enter', 'esc'];
const keyButton = key => `<button type="button" class="key" data-key="${attribute(key)}">${escape(keyInWords(key))}</button>`;
const hasKeys = part => part.keys.length > 0;
/** The keys that also stand under a part as buttons, for hands without a keyboard. */
const touchKeys = part => handy.filter(key => part.keys.some(({keys}) => keys.includes(key)));
/** How to try a part. A phone has no keyboard for it, so there it's the buttons. */
export const hintFor = part =>
  hasKeys(part) ? `<b class="js typed">${typed.has(part.name) ? 'click it and type.' : 'click it, then use the keys.'}</b>${touchKeys(part).length > 0 ? '<b class="js touched">use the keys under it.</b>' : ''}` : '';

/** How many rows a part takes when a visitor answers it another way than its recording does. They are free from the start, so the page never jumps. */
export const tallest = {deploy: 18};
const roomFor = (rows, {screen}) => ({rows, screen: Array.from({length: rows}, (_, i) => screen[i] ?? '')});

const endOf = ({screen}, rows) => ({rows, screen: screen.slice(-rows)});
/** A part that runs. Until it does, and without JavaScript, its fullest moment stands there. */
export function demo(part, read, {picture = part.name, name = nameOf(part.title), columns, widths, hold, given, atLeast = 0, more = ''} = {}) {
  const recorded = read(picture);
  // A window that is held to a number of rows shows the end of a long screen, like a terminal does.
  const fit = hold ? shot => endOf(shot, hold.window) : (shot, rows = 0) => roomFor(Math.max(shot.rows, tallest[part.name] ?? 0, rows), shot);
  // `atLeast` is for a place that's narrower than the recording. More lines break there.
  const [small, normal] = [fit(recorded.small, atLeast), fit(recorded.normal)];
  const isLive = hasKeys(part);
  const role = isLive ? ` role="application" tabindex="0" data-takes-keys aria-label="${name}, running. Its keys work while you are in it, and ${part.name === 'split-pane' ? 'Shift+Tab' : 'Tab'} leaves it."` : ` role="img" aria-label="${name} in a terminal"`;
  const touch = touchKeys(part);
  return `<div class="stage"><div class="demo" data-part="${part.name}" data-rows="${small.rows} ${normal.rows}"${columns ? ` data-columns="${columns}"` : ''}${hold ? ` data-hold="${attribute(JSON.stringify(hold))}"` : ''}${given ? ` data-options="${attribute(JSON.stringify(given))}"` : ''}${more}${role}${columns === 48 ? ' style="--wide:min(100%,432px)"' : ''}>${columns === 48 ? still(small.screen, 48) : stills(small.screen, normal.screen, widths)}</div>${touch.length > 0 ? `<div class="touch js">${touch.map(keyButton).join('')}</div>` : ''}</div>`;
}

/** Choices in a row, with a line under the one that's on. */
export const tabs = (name, choices, chosen, label) =>
  `<div class="tabs js" role="radiogroup" aria-label="${attribute(label)}">${choices.map(([value, text = value]) => `<label><input type="radio" name="${name}" value="${attribute(String(value))}"${value === chosen ? ' checked' : ''}><span>${escape(String(text))}</span></label>`).join('')}</div>`;

export const copyLine = text => `<div class="copy line"><code>${escape(text)}</code>${copyButton}</div>`;

export const accents = {yellow: '#ffd21f', orange: '#ff7a2f', red: '#ff5a52', pink: '#ff7ac2', violet: '#a98bff', blue: '#5b9dff', cyan: '#3fd3df', green: '#52d98b'};
export const swatch = (value, name, color) => `<label><input type="radio" name="accent" value="${value}" aria-label="${name}"${value ? '' : ' checked'}><span style="--color:${color}"></span></label>`;
/** What someone can change about every part at once. */
const look = `<form class="opts js" data-look>
<span>theme</span>${tabs('theme', themes.map(({name}) => [name, name.replace('-', ' ')]), 'slash', 'Theme')}
<span>accent</span><div class="tabs swatches" role="radiogroup" aria-label="Accent">${swatch('', 'the one of the theme', 'var(--own)')}${Object.entries(accents).map(([name, color]) => swatch(color, name, color)).join('')}</div>
<span>frame</span>${tabs('border', frames.map(frame => [frame]), 'none', 'Frame')}
<span>loader</span>${tabs('spinner', [['dots'], ['bars'], ['corner'], ['pulse']], 'dots', 'Loader')}
<span>spacing</span>${tabs('density', [['comfortable'], ['compact']], 'comfortable', 'Spacing')}
</form>`;

/** That look as code. It changes with the choices. */
export const lookCode = `<div class="copy"><pre data-theme-code><code>${colored(themeCode({}), 'tsx')}</code></pre>${copyButton}</div>`;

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
export function pieceBlock(part, {follows = false} = {}) {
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

/** The name in big letters, as wide as its place. */
export const bigName = ({parts, read}) => `<div class="mark" data-nosnippet>${demo(parts.find(({name}) => name === 'dot-title'), read, {picture: 'mark', widths: markWidths, given: {children: 'slashui', texture: 'slashes', height: 16}, more: ' data-fill aria-hidden="true"'})}</div>`;

/** What a kind of part is called in an address. */
const placeOf = group => group.toLowerCase().replaceAll(' ', '-');

/** The end of every page: all the ways on, and a word to type over. */
function foot(all) {
  const {parts, guides} = all;
  const list = (title, [address, some], entries) => `<nav class="cell" aria-label="${title}"><p>${address ? `<a href="${address}">${title.toLowerCase()} <i>${some.length}</i></a>` : title.toLowerCase()}</p><ul>${entries.map(([to, text, count = '']) => `<li><a href="${to}">${text}${count && ` <i>${count}</i>`}</a></li>`).join('')}</ul></nav>`;
  return `<footer>
<div class="cells">
${list('Parts', ['/parts', parts], Array.from(byGroup(parts), ([group, some]) => [`/parts#${placeOf(group)}`, group, some.length]))}
${list('Guides', ['/docs/start', guides], guides.map(guide => [linkTo(guide), escape(guide.title)]))}
${list('Project', [], [['/changelog', 'Changelog'], [`${source}/issues`, 'Report a bug'], ['https://www.npmjs.com/package/slashtui', 'npm'], [`${source}/blob/main/LICENSE`, 'MIT licence'], ['/llms.txt', 'llms.txt'], ['/#pro', 'slashui Pro']])}
<div class="cell call"><p><b>it's all on GitHub.</b> a star helps other people find it.</p><div class="go">${star()}${copyLine('npx slashtui')}</div></div>
<div class="cell word">
<div class="prompt"><label class="js"><span aria-hidden="true">❯</span><input type="text" name="word" placeholder="type your app's name" aria-label="A name, to see it in big letters" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true"></label><p class="links"><a href="/docs/dot-title">made with dot title</a></p></div>
${bigName(all)}
</div>
</div>
<p class="last"><span>free and open source</span><button type="button" class="js" data-do="theme">theme <i data-theme-name>slash</i></button><button type="button" class="js" data-do="still">stop all motion</button><a href="#content">back to the top</a></p>
</footer>`;
}

/** Before anything is drawn: the theme someone picked last time. */
const early = `<script>{const r=document.documentElement;r.dataset.js='';try{const l=JSON.parse(localStorage.getItem('look'));if(l){r.dataset.theme=l.theme;for(const k in l.colors)r.style.setProperty(k,l.colors[k])}}catch{}}</script>`;

/** Counts visits for the owner. Stores nothing in the browser. The key is public, and only works for slashui.dev. */
const counter = '<script defer src="https://collect.tracwell.app/script.js" data-project-key="tw_live_20f1eddaa8f6497dbaddec761e73e919" data-collection-mode="private" data-respect-do-not-track="true"></script>';

export function page(all, {title, description, path, markdown, data, fonts, isHome = false, main}) {
  const about = attribute(plain(description));
  const isOneOf = list => list.some(one => linkTo(one) === path);
  const here = path === '/parts' || isOneOf(all.parts) ? '/parts' : isOneOf(all.guides) ? '/docs/start' : undefined;
  const way = (address, text) => `<a href="${address}"${address === here ? ` aria-current="${path === here ? 'page' : 'true'}"` : ''}>${text}</a>`;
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
${isHome ? '<link rel="stylesheet" href="/home.css">\n' : ''}${markdown ? `<link rel="alternate" type="text/markdown" href="${markdown}">\n` : ''}${early}
${isHome ? '<link rel="modulepreload" href="/tube.js">\n' : ''}<script type="module" src="/site.js"></script>
${isHome ? '<script type="module" src="/home.js"></script>\n' : ''}${counter}
<noscript><style>.js{display:none!important}</style></noscript>
${data ? `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>\n` : ''}</head>
<body>
<a class="skip" href="#content">Skip to the content</a>
<header class="top">
<a class="logo" href="/">${dial()}<span>slashui</span></a>
<nav aria-label="Site">${way('/parts', `parts <i>${all.parts.length}</i>`)}${way('/docs/start', 'guides')}</nav>
<button type="button" class="js" data-do="find" aria-keyshortcuts="/"><span><i aria-hidden="true">/</i> <span>search</span> <span>parts and guides</span></span></button>
<button type="button" class="js" data-do="theme" aria-keyshortcuts="T"><b aria-hidden="true"></b><span>theme <i data-theme-name>slash</i></span></button>
${star(`<b class="count js">${starSign}<span data-stars></span></b>`)}
</header>
<main id="content" tabindex="-1"${isHome ? '' : ' class="part"'}>
${main}
</main>
${foot(all)}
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

// --- all parts ---

/** What people call it when they look for one, behind its name. */
const called = words => ` <small>/ ${words}</small>`;

export function partsPage(all, read, fonts) {
  const groups = [...byGroup(all.parts).keys()];
  // A whole screen gets the whole width.
  const isScreen = part => part.group === groups[0];
  const isFirst = part => part === all.parts.find(({group}) => group === part.group);
  const card = part => `<article${isFirst(part) ? ` id="${placeOf(part.group)}"` : ''} data-kind="${attribute(part.group)}"${isScreen(part) ? ' class="wide"' : ''}><h2><a href="${linkTo(part)}">${nameOf(part.title)}</a></h2><p>${sentence(part.line)}</p>${demo(part, read, isScreen(part) ? {} : {columns: 48})}</article>`;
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
