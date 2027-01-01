// slashui.dev as plain files: a page for each part and guide, made from the source, the recordings and the guides.
//   pnpm site          build it and show it on this computer
//   pnpm site:build    only build it
import {spawnSync} from 'node:child_process';
import {copyFileSync, cpSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {createServer} from 'node:http';
import {dirname, extname, join, normalize, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {themes} from '../packages/demo/dist/packages/demo/src/themes.js';
import {buildLive} from './live.mjs';
import {icon} from './logo.mjs';
import {buildPages, pathOf, writePages} from './pages.mjs';
import {agentsPage} from './site-agents.mjs';
import {homePage} from './site-home.mjs';
import {addressOf, changelogPage, guidePage, notFound, partPage, partsPage} from './site-pages.mjs';

const root = join(import.meta.dirname, '..');
const clips = join(root, 'apps/docs/clips');
/** What was recorded of a part: two stills, its states and its log. */
const recorded = name => JSON.parse(readFileSync(join(clips, `${name}.json`), 'utf8'));

// --- styles ---

/** Every theme as variables: the window it was made for, and a colour for each meaning. The pages use nothing else. */
function themeStyles() {
  const isBand = role => /(?:Band|Word)$/.test(role) && role !== 'onBand';
  const all = themes.map(theme => {
    const side = theme.name === 'paper' ? 'light' : 'dark';
    const {background, text} = theme.window[side];
    // High contrast has bold and inverse in the place of colours. A picture of another theme needs greys for it, or words would be as bright as what's under them.
    const grey = share => `color-mix(in srgb, var(--text) ${share}%, var(--ground))`;
    const plain = {track: grey(45), selectionBand: grey(25), accentBand: 'var(--text)', onAccent: 'var(--ground)'};
    const colors = Object.entries(theme[side]).map(([role, [color]]) => [role, String(color).startsWith('#') ? color : plain[role] ?? (isBand(role) ? 'transparent' : 'var(--text)')]);
    const own = {ground: background, ...Object.fromEntries(colors), text, own: `${Object.fromEntries(colors).accentBand}`};
    return `[data-theme="${theme.name}"]{color-scheme:${side};${Object.entries(own).map(([name, color]) => `--${name}:${color}`).join(';')}}`;
  });
  const roles = Object.keys(themes[0].dark).filter(role => role !== 'text');
  // A band is also a text colour: the side of a button is made of characters.
  return [...all, ...roles.map(role => `.c-${role}{color:var(--${role})}${isBand(role) ? `.b-${role}{background:var(--${role})}` : ''}`)].join('\n');
}

// --- building and showing ---

export function buildSite(folder = join(root, 'apps/docs/dist'), read = recorded) {
  const {parts, guides} = writePages(folder);
  const all = {parts, guides, read};
  const fonts = readdirSync(join(root, 'apps/docs/site/fonts')).filter(file => file.endsWith('.woff2'));
  const put = (path, text) => {
    mkdirSync(dirname(join(folder, path)), {recursive: true});
    writeFileSync(join(folder, path), text);
  };
  put('index.html', homePage(all, read, fonts));
  put('parts.html', partsPage(all, read, fonts));
  const fileOf = one => `${pathOf(one).slice(1)}.html`;
  for (const part of parts) put(fileOf(part), partPage(part, all, read, fonts));
  for (const guide of guides) put(fileOf(guide), guide.name === 'coding-agents' ? agentsPage(guide, all, read, fonts, path => readFileSync(join(folder, path), 'utf8')) : guidePage(guide, all, fonts));
  put('changelog.html', changelogPage(all, fonts));
  const addresses = ['/', '/parts', ...[...guides, ...parts].map(pathOf), '/changelog'];
  put('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${addresses.map(path => `<url><loc>${addressOf(path)}</loc></url>`).join('\n')}\n</urlset>\n`);
  put('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${addressOf('/sitemap.xml')}\n`);
  put('404.html', notFound(all, fonts));
  put('icon.svg', icon);
  put('style.css', `${readFileSync(join(root, 'apps/docs/site/style.css'), 'utf8')}\n${themeStyles()}\n`);
  cpSync(join(root, 'apps/docs/site/fonts'), join(folder, 'fonts'), {recursive: true});
  // Cloudflare reads this. A typeface has its version in its name, so a browser can keep it and doesn't have to ask on every page.
  // And the Markdown copy of a page says which page it belongs to, so a search shows the page.
  const copyOf = (file, path) => `\n${file}\n  Link: <${addressOf(path)}>; rel="canonical"\n`;
  put('_headers', `/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n${copyOf('/docs/*.md', '/docs/:splat')}${['/agents', '/parts', '/changelog'].map(path => copyOf(`${path}.md`, path)).join('')}`);
  // And this. The page for agents stood with the guides until January 2027.
  put('_redirects', '/docs/coding-agents /agents 301\n/docs/coding-agents.md /agents.md 301\n');
  // The pictures are the README's, and npm can only show one that's online.
  for (const file of ['home.css', 'home.js', 'site.js', 'stars.js', 'code.js', 'copy.js', 'tube.js', 'waitlist.js', 'readme-dark.svg', 'readme-light.svg', 'share.png']) copyFileSync(join(root, 'apps/docs/site', file), join(folder, file));
  return all;
}

const types = {'.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.md': 'text/markdown', '.txt': 'text/plain', '.svg': 'image/svg+xml', '.png': 'image/png', '.xml': 'application/xml', '.woff2': 'font/woff2'};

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

const filesIn = path => (statSync(path).isFile() ? [path] : readdirSync(path, {recursive: true, withFileTypes: true}).filter(entry => entry.isFile()).map(entry => join(entry.parentPath, entry.name)));
const changedAt = path => statSync(path, {throwIfNoEntry: false})?.mtimeMs ?? 0;

/** Whether every recording is there, and newer than everything that can be seen in it. */
export function isRecorded(parts, clips, sources) {
  const names = [...parts.map(({name}) => name), 'mark'];
  return Math.min(...names.map(name => changedAt(join(clips, `${name}.json`)))) > Math.max(...sources.flatMap(filesIn).map(changedAt));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const sources = ['packages/core/src', 'packages/demo/src', ...['ui', 'blocks', 'themes', 'examples', 'states'].map(name => `registry/${name}`), 'scripts/clips.mjs', 'scripts/cells.mjs'].map(path => join(root, path));
  if (!isRecorded(buildPages().parts, clips, sources)) {
    console.log('Recording every part first. This takes about 40 seconds.');
    const {status} = spawnSync('node', [join(root, 'scripts/clips.mjs')], {stdio: ['ignore', 'inherit', 'ignore']});
    if (status !== 0) process.exit(status ?? 1);
  }
  const folder = join(root, 'apps/docs/dist');
  rmSync(folder, {recursive: true, force: true}); // or the page of a part that's gone would stay
  const {parts, guides} = buildSite(folder);
  await buildLive(join(folder, 'live'));
  console.log(`${parts.length} parts and ${guides.length} guides, in ${folder}`);
  if (process.argv.includes('--show')) {
    const site = await serve(folder, 4321).catch(() => serve(folder, 0));
    console.log(`Look at it: ${site.url}   (ctrl+c stops it)`);
  }
}
