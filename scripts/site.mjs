// slashui.dev as plain files: a page for each part and guide, made from the source, the recordings and the guides.
//   pnpm site          build it and show it on this computer
//   pnpm site:build    only build it
import {spawnSync} from 'node:child_process';
import {copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {dirname, extname, join, normalize, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {slash} from '../packages/core/dist/src/theme/slash.js';
import {frames, themes} from '../packages/demo/dist/packages/demo/src/themes.js';
import {escape} from './cells.mjs';
import {attribute, codeBlock, colored, copyButton, markdownToHtml, sentence} from './markdown.mjs';
import {addCommand, buildPages, keyInWords, makeItYours, writePages} from './pages.mjs';
import {sixteen} from './picture.mjs';
import {site} from './registry.mjs';

const root = join(import.meta.dirname, '..');
const clips = join(root, 'apps/docs/clips');
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const recorded = {
  clip: (name, columns) => json(join(clips, `${name}-${columns}.json`)),
  rest: name => json(join(clips, `${name}.json`)),
  looks: columns => json(join(clips, `looks-${columns}.json`)),
};

/** The same text in the plainest form, for a title or a description. */
const plain = text => text.replaceAll('`', '').replaceAll(/\[([^\]]+)\]\([^)]+\)/g, '$1');

// --- pieces ---

const rowsHtml = rows => rows.map(row => `<div>${row || ' '}</div>`).join('');
const stillOf = ({frames: moments, rows, text, still}) => {
  const screen = Array(rows).fill('');
  for (const [, ...changes] of moments.slice(0, still + 1)) for (let i = 0; i < changes.length; i += 2) screen[changes[i]] = text[changes[i + 1]];
  return screen;
};
/** A still terminal, as wide as its columns. */
const screen = (rows, {columns, label, only = ''}) => `<div class="screen${only}" role="img" aria-label="${attribute(label)}" style="--columns:${columns}">${rowsHtml(rows)}</div>`;
/** The same at 48 columns for a phone and at 80 for the rest. Only one of them shows. */
const twoScreens = (small, normal, label) => `${screen(small, {columns: 48, label, only: ' small'})}\n${screen(normal, {columns: 80, label, only: ' normal'})}`;

const choices = (name, options, chosen, {label}) =>
  `<fieldset class="choices"><legend>${label}</legend>${options.map(option => `<label><input type="radio" name="${name}" value="${option}"${option === chosen ? ' checked' : ''}><span>${option}</span></label>`).join('')}</fieldset>`;

const playButton = isMoving => `<button type="button" data-play${isMoving ? '' : ' hidden'}>Play</button>`;

/** A recording. Without JavaScript it's its fullest moment, with fewer columns on a phone. */
function player({name, title}, read, {withWidths = true} = {}) {
  const [small, normal] = [48, 80].map(columns => read.clip(name, columns));
  const caption = `<figcaption class="js">${playButton(normal.frames.length > 1)}${withWidths ? choices('columns', [48, 80, 120], 80, {label: 'Columns'}) : ''}</figcaption>`;
  const screens = twoScreens(stillOf(small), stillOf(normal), `${title} in a terminal`);
  // Another width is another height, so what you press stands above it and stays under your finger.
  return `<figure class="player" data-clip="${name}">\n${withWidths ? `${caption}\n${screens}` : `${screens}\n${caption}`}\n</figure>`;
}

const promptFor = ({name, title}) => `I'm building a terminal app with React and Ink. Add ${title} with \`${addCommand(name)}\`, then read ${site}/docs/${name}.md. Use only the props it lists. The copied file is mine to edit.`;

const copyLine = text => `<div class="copy"><code>${escape(text)}</code>${copyButton}</div>`;
const copyText = text => `<div class="copy"><code class="prose">${escape(text)}</code>${copyButton}</div>`;

// --- the frame around every page ---

const fonts = readdirSync(join(root, 'apps/docs/site/fonts')).filter(file => file.endsWith('.woff2'));

function page({title, description, markdown, here, main, aside = '', wide = false}) {
  const link = (href, text, isHere) => `<a href="${href}"${isHere ? ' aria-current="true"' : ''}>${text}</a>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta name="description" content="${attribute(plain(description))}">
<link rel="icon" href="/icon.svg">
${fonts.map(file => `<link rel="preload" href="/fonts/${file}" as="font" type="font/woff2" crossorigin>`).join('\n')}
<link rel="stylesheet" href="/style.css">
${markdown ? `<link rel="alternate" type="text/markdown" href="${markdown}">\n` : ''}<script>try{const s=localStorage.getItem('scheme');if(s)document.documentElement.style.colorScheme=s}catch{}</script>
<script type="module" src="/site.js"></script>
<noscript><style>.js{display:none!important}</style></noscript>
</head>
<body>
<a class="skip" href="#content">Skip to the content</a>
<header class="top">
<a class="brand" href="/">slashtui</a>
<nav aria-label="Site">${link('/#parts', 'Parts', here === 'parts')}${link('/docs/start', 'Guides', here === 'guides')}</nav>
<fieldset class="choices scheme js"><legend>Colours</legend><label><input type="radio" name="scheme" value="light"><span>Light</span></label><label><input type="radio" name="scheme" value="dark"><span>Dark</span></label></fieldset>
</header>
<div class="${wide ? 'wide' : 'beside'}">
<main id="content" tabindex="-1">
${main}
</main>
${aside}
</div>
<footer>
<p>slashtui lives at slashui.dev. It's open source, under the MIT licence.</p>
<nav aria-label="More">${link('/docs/start', 'Getting started')}${link('/changelog', 'Changelog')}${link('/llms.txt', 'llms.txt')}</nav>
</footer>
</body>
</html>
`;
}

const byGroup = parts => Map.groupBy(parts, ({group}) => group);
const finder = label => `<form class="find js" role="search"><label for="find">${label}</label><input id="find" type="search" placeholder="${label}" autocomplete="off" spellcheck="false" data-1p-ignore data-lpignore="true"><kbd aria-hidden="true">/</kbd></form>`;

/** `words` are what else people call it, for the finder. */
const linkTo = ({name, words}) => `<a href="/docs/${name}"${words ? ` data-words="${words}"` : ''}`;

/** All pages, with a mark at the one you're on. */
function list({parts, guides}, here) {
  const entry = one => `<li>${linkTo(one)}${one.name === here ? ' aria-current="page"' : ''}>${escape(one.title)}</a></li>`;
  const group = (title, entries) => `<h2>${title}</h2><ul>${entries.map(entry).join('')}</ul>`;
  return `<nav class="list" aria-label="All pages" data-list>
${finder('Find a page')}
${group('Guides', guides)}
${Array.from(byGroup(parts), ([title, entries]) => group(title, entries)).join('\n')}
<p class="none" hidden>No page matches that word.</p>
</nav>`;
}

// --- pages ---

function propsHtml(props, ink) {
  const row = ({name, required, type, doc, default: value}) =>
    `<div><dt><code>${name}</code>${required ? '<small>required</small>' : ''}</dt><dd><code>${colored(type, 'ts')}</code>${doc || value ? `<p>${sentence([doc, value && `Default: \`${value}\``].filter(Boolean).join(' '))}</p>` : ''}</dd></div>`;
  return `<dl class="props">${props.map(row).join('')}</dl>${ink ? `<p>And everything Ink's <code>${ink}</code> takes.</p>` : ''}`;
}

const keysHtml = keys => {
  const isRow = keys.length > 2 && keys.every((key, i) => key === String(i + 1));
  const kbd = key => `<kbd>${escape(keyInWords(key))}</kbd>`;
  return isRow ? `${kbd('1')} to ${kbd(String(keys.length))}` : keys.map(kbd).join(' ');
};

/** What a program or a CI run gets. Long ones are cut, and say so. */
function logHtml({out, err, code}) {
  const most = 14;
  const stream = (name, text) => {
    const lines = text.replace(/\n$/, '').split('\n');
    const rest = lines.length - most;
    return text && `<figure class="log"><figcaption>${name}</figcaption><pre>${escape(lines.slice(0, most).join('\n'))}${rest > 0 ? `\n<span class="c-muted">… and ${rest} more ${rest === 1 ? 'line' : 'lines'}</span>` : ''}</pre></figure>`;
  };
  if (!out && !err) return '';
  return `<p>What the example above writes when nobody is there${code ? `. It leaves with exit code ${code}` : ''}:</p>${stream('stdout', out)}${stream('stderr', err)}`;
}

function partPage(part, all, read) {
  const {name, title, line, more, use, example, script, components, types, keys, log} = part;
  const {states, log: written} = read.rest(name);
  const withProps = components.filter(({props}) => props.length > 0);
  const main = [
    `<h1>${title}</h1>`,
    `<p class="lede">${sentence(line)}</p>`,
    more && `<p>${sentence(more)}</p>`,
    player(part, read),
    '<h2 id="add">Add it</h2>',
    copyLine(addCommand(name)),
    `<p>It lands in <code>components/slashtui/</code>, or in <code>src/components/slashtui/</code> when there's a <code>src</code> folder, with the parts it's made of. Then, in a file next to <code>components</code>:</p>`,
    codeBlock(use, 'tsx'),
    '<p>Or give this to your coding agent:</p>',
    copyText(promptFor(part)),
    '<h2 id="example">Example</h2>',
    script
      ? '<p>A whole app:</p>'
      : `<p>A whole app. Paste it into a file next to <code>components</code>, or add it with the first command and run it with the second.</p>${copyLine(example.add)}${copyLine(example.run)}`,
    codeBlock(example.code, 'tsx'),
    script && `<h2 id="yours">Put your own work in</h2><p><code>${script.file}</code>: ${sentence(script.line)}</p>${codeBlock(script.types.map(type => type.code).join('\n\n'), 'ts')}`,
    states.length > 1 &&
      `<h2 id="states">States</h2>${states.map(state => `<figure class="state"><figcaption>${escape(state.title)}</figcaption>${twoScreens(state.small, state.normal, `${title}: ${state.title}`)}</figure>`).join('')}`,
    withProps.length > 0 && '<h2 id="props">Props</h2>',
    ...withProps.map(({name: component, line: what, takes, props, ink}) => {
      const heading = withProps.length > 1 || component !== title ? `<h3><code>${component}${takes.length > 0 ? escape(`<${takes.join(', ')}>`) : ''}</code></h3><p>${sentence(what)}</p>` : '';
      return heading + propsHtml(props, ink);
    }),
    types.length > 0 && `<h3 id="types">Types</h3>${codeBlock(types.map(type => type.code).join('\n\n'), 'ts')}`,
    keys.length > 0 && `<h2 id="keys">Keys</h2><table class="keys"><thead><tr><th scope="col">Key</th><th scope="col">What it does</th></tr></thead><tbody>${keys.map(({keys: some, does}) => `<tr><td>${keysHtml(some)}</td><td>${sentence(does)}</td></tr>`).join('')}</tbody></table>`,
    `<h2 id="log">In a log</h2><p>${sentence(log)} More about <a href="/docs/logs">logs and CI</a>.</p>${logHtml(written)}`,
    `<h2 id="change">Make it yours</h2><ul>${makeItYours(part).map(text => `<li>${sentence(text)}</li>`).join('')}</ul>`,
    `<p class="after"><a href="/docs/${name}.md">This page as Markdown</a></p>`,
  ];
  return page({title: `${title} - slashtui`, description: [line, more].filter(Boolean).join(' '), markdown: `/docs/${name}.md`, here: 'parts', main: main.filter(Boolean).join('\n'), aside: list(all, name)});
}

function guidePage({name, title, line, text}, all) {
  const rest = text.slice(text.indexOf(line) + line.length);
  const main = `<h1>${escape(title)}</h1>\n<p class="lede">${sentence(line)}</p>\n${markdownToHtml(rest)}\n<p class="after"><a href="/docs/${name}.md">This page as Markdown</a></p>`;
  return page({title: `${title} - slashtui`, description: line, markdown: `/docs/${name}.md`, here: 'guides', main, aside: list(all, name)});
}

/** What finished means here. The README says the same. */
export const promises = [
  ['A held key never says yes', 'A card waits until you have stopped typing, and an Enter that was meant for something else answers nothing. Mark a question as dangerous and it starts on No.'],
  ['What is finished stays', 'It goes into the terminal\'s own scrollback once, where you can scroll and copy it. Only what still changes is drawn again.'],
  ['You can resize the window at any time', 'Rows wrap again, frames stay whole, and old ones don\'t pile up above. At 48 columns the same screen has its own layout.'],
  ['In a pipe or in CI it is plain text', 'The answer goes to stdout and the work to stderr, so a pipe gets only what you asked for. When nobody can answer a question, it names the option to pass and leaves with exit code 1.'],
  ['Without colour it still says everything', 'Every state has a mark or a word. It works with all colours, 256, 16 or none, and in terminals that only have plain characters.'],
  ['There is a mode for screen readers', 'With `SLASHTUI_SCREEN_READER=1` each finished thing is written once, as lines, without frames and without anything that moves.'],
];

/** The code for a look. The script changes the two words in it, and shows the second one for a theme that isn't in core. */
const lookCode = (imports, name) => {
  const code = colored(`${imports}\n\nrenderApp(<App />, {\n  theme: {...${name}, border: '${slash.border}'},\n  density: 'comfortable',\n});`, 'tsx');
  return `<pre class="says" data-says="${name}"${name === 'slash' ? '' : ' hidden'}><code>${code.replace(slash.border, '<span data-frame>$&</span>').replace(/comfortable/, '<span data-density>$&</span>')}</code></pre>`;
};

function homePage(all, read) {
  const {parts} = all;
  const [first] = parts;
  const usual = `${slash.name} ${slash.border} comfortable`;
  const [small, normal] = [48, 80].map(columns => read.looks(columns).looks[usual]);
  const agentPrompt = `I'm building a terminal app with React and Ink. Read ${site}/llms.txt, pick the parts that fit, and add each one with \`npx shadcn@latest add ${site}/r/<part>.json\`. Read ${site}/docs/<part>.md before you use it, and use only the props it lists. The copied files are mine to edit.`;
  const entry = part => `<li>${linkTo(part)}><span>${part.title}</span><small>${sentence(part.line)}</small></a></li>`;
  const main = `<section class="pair hero">
<div>
<h1>The finished terminal UI kit for AI agents</h1>
<p class="lede">${parts.length} parts for coding agents and command line tools, built with Ink, React and TypeScript. Each one already handles held keys, narrow windows, missing colours and logs. One command copies it into your project, and the file is yours to change.</p>
${copyLine('npx slashtui')}
<p>That plays every part in your own terminal. To put one in a project, <a href="/docs/start">get started</a>. It's free, and you don't need an account.</p>
</div>
${player(first, read, {withWidths: false})}
</section>

<section class="pair" id="parts">
<div data-list>
<h2>${parts.length} parts</h2>
${finder('Find a part')}
${Array.from(byGroup(parts), ([title, entries]) => `<h3>${title}</h3><ul class="parts">${entries.map(entry).join('')}</ul>`).join('\n')}
<p class="none" hidden>No part matches that word.</p>
</div>
<div class="preview js" data-preview>
<h3><a href="/docs/${first.name}">${first.title}</a></h3>
<p>${sentence(first.line)}</p>
<figure class="player"><div class="screen" role="img" aria-label="${first.title} in a terminal" style="--columns:80"></div><figcaption>${playButton(true)}</figcaption></figure>
${copyLine(addCommand(first.name))}
</div>
</section>

<section class="pair" id="look">
<div>
<h2>Your look, in one file</h2>
<p>Parts ask for a meaning, like danger. One theme file says what that looks like, so you change all of them at once.</p>
<form class="js" data-look>
${choices('theme', themes.map(({name}) => name), slash.name, {label: 'Theme'})}
${choices('frame', frames, slash.border, {label: 'Frame'})}
${choices('density', ['comfortable', 'compact'], 'comfortable', {label: 'Density'})}
</form>
</div>
<figure class="player">
${twoScreens(small, normal, 'An agent asks before it edits a file')}
</figure>
<div>
${lookCode("import {renderApp, slash} from '@slashtui/core';", 'slash')}
${lookCode("import {renderApp} from '@slashtui/core';\nimport {theme} from './components/slashtui/theme.js';", 'theme')}
<p><a href="/docs/themes">Add a theme, or make your own</a></p>
</div>
</section>

<section class="pair" id="properly">
<h2>What every part handles</h2>
<dl class="promises">${promises.map(([what, how]) => `<div><dt>${what}</dt><dd>${sentence(how)}</dd></div>`).join('')}</dl>
</section>

<section class="pair" id="agents">
<div>
<h2>Give it to your coding agent</h2>
<p>Claude Code, Cursor and Codex can pick a part, add it and change it for you. Every page here is also there <a href="/llms.txt">as Markdown</a>, written from the source, so it can't name a prop that doesn't exist.</p>
<p><a href="/docs/coding-agents">How agents use it</a></p>
</div>
<div>
<p>A prompt to start with:</p>
${copyText(agentPrompt)}
<p>Or teach it once, with a skill:</p>
${copyLine(`npx skills add ${site}`)}
</div>
</section>`;
  return page({title: 'slashtui: the finished terminal UI kit for AI agents', description: 'A copy-paste terminal UI kit for AI agents and command line tools, built with Ink, React and TypeScript. Fewer components, every one done properly.', main, wide: true});
}

function changelogPage(all) {
  const [title, ...rest] = readFileSync(join(root, 'CHANGELOG.md'), 'utf8').split('\n');
  return page({title: 'Changelog - slashtui', description: 'What is new in slashtui, version by version, with one line for each part that changed.', main: `<h1>${escape(title.replace('# ', ''))}</h1>\n${markdownToHtml(rest.join('\n'))}`, aside: list(all)});
}

const notFound = all =>
  page({title: 'Nothing here - slashtui', description: 'There is no page at this address on slashui.dev.', main: '<h1>There is no page here</h1>\n<p class="lede">The address may have a typing mistake in it. Every part and every guide is in the list, or start at <a href="/">the home page</a>.</p>', aside: list(all)});

// --- styles ---

/** The colours of a terminal, by meaning. One recording works in every theme, dark and light. */
function themeStyles() {
  const color = (value, scheme) => (typeof value === 'number' ? sixteen[scheme][value] : value?.startsWith('#') ? value : undefined);
  return themes
    .map(theme => {
      const own = Object.keys(theme.dark).flatMap(role => {
        const [dark, light] = [color(theme.dark[role][0], 'dark'), color(theme.light[role][0], 'light')];
        return dark || light ? [`--${role}:light-dark(${light ?? 'currentColor'},${dark ?? 'currentColor'})`] : [];
      });
      return `${theme === slash ? ':root' : `[data-theme="${theme.name}"]`}{${own.join(';')}}`;
    })
    .concat(
      Object.keys(slash.dark).filter(role => color(slash.dark[role][0], 'dark')).map(role => (/Band$|Word$/.test(role) && role !== 'onBand' ? `.b-${role}{background:var(--${role})}` : `.c-${role}{color:var(--${role})}`)),
    )
    .join('\n');
}

const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>path{fill:none;stroke:#A74A04;stroke-width:5;stroke-linecap:round;stroke-linejoin:round}@media(prefers-color-scheme:dark){path{stroke:#FC9E47}}</style><path d="M11 6l10 10-10 10"/></svg>
`;

// --- building and showing ---

export function buildSite(folder = join(root, 'apps/docs/dist'), read = recorded) {
  const {parts, guides} = writePages(folder);
  const all = {parts, guides};
  const put = (path, text) => {
    mkdirSync(dirname(join(folder, path)), {recursive: true});
    writeFileSync(join(folder, path), text);
  };
  put('index.html', homePage(all, read));
  for (const part of parts) put(`docs/${part.name}.html`, partPage(part, all, read));
  for (const guide of guides) put(`docs/${guide.name}.html`, guidePage(guide, all));
  put('changelog.html', changelogPage(all));
  put('404.html', notFound(all));
  put('icon.svg', icon);
  put('style.css', `${readFileSync(join(root, 'apps/docs/site/style.css'), 'utf8')}\n${themeStyles()}\n`);
  cpSync(join(root, 'apps/docs/site/fonts'), join(folder, 'fonts'), {recursive: true});
  // Cloudflare reads this. A typeface has its version in its name, so a browser can keep it and doesn't have to ask on every page.
  put('_headers', '/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n');
  // The pictures are the README's, and npm can only show one that's online.
  for (const file of ['site.js', 'player.js', 'copy.js', 'readme-dark.svg', 'readme-light.svg']) copyFileSync(join(root, 'apps/docs/site', file), join(folder, file));
  for (const {name} of parts) for (const columns of [48, 80, 120]) put(`clips/${name}-${columns}.json`, JSON.stringify(read.clip(name, columns)));
  for (const columns of [48, 80]) put(`clips/looks-${columns}.json`, JSON.stringify(read.looks(columns)));
  return all;
}

const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.md': 'text/markdown', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};

/** The folder the way the real server shows it: `/docs/select` is `docs/select.html`. Only for this computer. */
export async function serve(folder, port) {
  const fileFor = path => [path, `${path}.html`, join(path, 'index.html')].map(one => normalize(join(folder, one))).find(file => file.startsWith(folder + sep) && statSync(file, {throwIfNoEntry: false})?.isFile());
  const server = createServer((request, response) => {
    let path = '/404';
    try {
      path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    } catch {}
    const file = fileFor(path);
    const shown = file ?? join(folder, '404.html');
    response.writeHead(file ? 200 : 404, {'content-type': `${types[extname(shown)] ?? 'application/octet-stream'}; charset=utf-8`, 'cache-control': 'no-store'});
    response.end(readFileSync(shown));
  });
  await new Promise((done, fail) => server.once('error', fail).listen(port, '127.0.0.1', done));
  return {url: `http://localhost:${server.address().port}`, close: () => server.close()};
}

const filesIn = path => readdirSync(path, {recursive: true, withFileTypes: true}).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name));
const changedAt = path => statSync(path, {throwIfNoEntry: false})?.mtimeMs ?? 0;

/** Whether every recording is there, and newer than everything that can be seen in it. */
export function isRecorded(parts, clips, sources) {
  const names = [...parts.flatMap(({name}) => ['', '-48', '-80', '-120'].map(end => name + end)), 'looks-48', 'looks-80'];
  return Math.min(...names.map(name => changedAt(join(clips, `${name}.json`)))) > Math.max(...sources.flatMap(filesIn).map(changedAt));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const sources = ['packages/core/src', 'packages/demo/src', ...['ui', 'blocks', 'themes', 'examples', 'states'].map(name => `registry/${name}`)].map(path => join(root, path));
  if (!isRecorded(buildPages().parts, clips, sources)) {
    console.log('Recording every part first. This takes about half a minute.');
    const {status} = spawnSync('node', [join(root, 'scripts/clips.mjs')], {stdio: ['ignore', 'inherit', 'ignore']});
    if (status !== 0) process.exit(status ?? 1);
  }
  const folder = join(root, 'apps/docs/dist');
  rmSync(folder, {recursive: true, force: true}); // or the page of a part that's gone would stay
  const {parts, guides} = buildSite(folder);
  console.log(`${parts.length} parts and ${guides.length} guides, in ${folder}`);
  if (process.argv.includes('--show')) {
    const site = await serve(folder, 4321).catch(() => serve(folder, 0));
    console.log(`Look at it: ${site.url}   (ctrl+c stops it)`);
  }
}
