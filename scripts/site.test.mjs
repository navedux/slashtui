import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {afterAll, beforeAll, describe, expect, test} from 'vitest';
import {markdownToHtml} from './markdown.mjs';
import {themes} from '../packages/demo/dist/packages/demo/src/themes.js';
import {keysInWords} from './pages.mjs';
import {countStars, shortNumber} from '../apps/docs/site/stars.js';
import {joinList} from '../apps/docs/site/waitlist.js';
import {tallest} from './site-pages.mjs';
import titles from '../apps/docs/titles.json' with {type: 'json'};
import {buildSite, isRecorded, serve} from './site.mjs';

// Recordings take half a minute, so here every part has the same small one.
const still = {rows: 2, screen: ['<i>✓</i> a &lt; b', '<span class="c-accent">done</span>']};
const recorded = () => ({
  small: still,
  normal: still,
  states: [{title: 'A list', small: ['on'], normal: ['one']}, {title: 'Nothing to choose', small: ['tw'], normal: ['two']}],
  log: {out: 'an <answer>\n', err: '[ok] work\n', code: 1},
});

const folder = mkdtempSync(join(tmpdir(), 'slashtui-site-'));
const {parts, guides} = buildSite(folder, recorded);
const read = path => readFileSync(join(folder, path), 'utf8');
const pages = readdirSync(folder, {recursive: true}).filter(file => file.endsWith('.html'));
const fileFor = path => [path, `${path}.html`, join(path, 'index.html')].map(one => join(folder, one)).find(file => existsSync(file) && !readdirOrNull(file));
const readdirOrNull = path => {
  try {
    return readdirSync(path);
  } catch {
    return null;
  }
};
const entities = {'&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"'};
const entitiesIn = text => text.replaceAll(/&(?:amp|lt|gt|quot);/g, entity => entities[entity]);
const textIn = html => entitiesIn(html.replaceAll(/<(script|style)\b[^]*?<\/\1>/g, '').replaceAll(/<[^>]+>/g, ''));
const meta = (html, name) => entitiesIn(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)">`).exec(html)?.[1] ?? '');
const dataIn = html => Array.from(html.matchAll(/<script type="application\/ld\+json">([^]*?)<\/script>/g), ([, json]) => JSON.parse(json));
/** Every tag of a page in order. One that has no end is empty. */
const tagsIn = html =>
  Array.from(html.replaceAll(/<(script|style)\b([^>]*)>[^]*?<\/\1>/g, '<$1$2></$1>').matchAll(/<(\/?)([a-z][a-z\d]*)\b[^>]*>/g), ([tag, isEnd, name]) => ({tag, name, isEnd: Boolean(isEnd), isEmpty: /^(?:meta|link|br|hr|img|input|wbr|path)$/.test(name) || tag.endsWith('/>')}));
/** The address a page has online. */
const addressOf = page => `https://slashui.dev/${page.replace(/(?:^index)?\.html$/, '')}`;

test('every part and every guide has a page, and there is a start, a changelog and a page for wrong links', () => {
  for (const {name} of [...parts, ...guides]) expect(pages).toContain(`docs/${name}.html`);
  expect(pages).toEqual(expect.arrayContaining(['index.html', 'parts.html', 'changelog.html', '404.html']));
});

describe.each(pages)('%s', page => {
  const html = read(page);

  test('the top and the bottom ask for a star, and lead to the repository', () => {
    for (const place of ['header class="top"', 'footer']) {
      const [tag] = place.split(' ');
      const link = new RegExp(`<${place}>[^]*?<a class="hl star" href="https://github\\.com/navedux/slashtui">([^]*?)</a>[^]*?</${tag}>`).exec(html);
      expect(link && textIn(link[1]), tag).toBe('star on GitHub');
    }
  });

  test('the bar at the top has the same five ways on, ends with the star, and says where you are', () => {
    const bar = /<header class="top">[^]*?<\/header>/.exec(html)[0];
    expect(Array.from(bar.matchAll(/ href="([^"]+)"| data-do="([^"]+)"/g), ([, address, job]) => address ?? job)).toEqual(['/', '/parts', '/docs/start', 'find', 'theme', 'https://github.com/navedux/slashtui']);
    const isOneOf = list => list.some(({name}) => page === `docs/${name}.html`);
    const here = page === 'parts.html' || isOneOf(parts) ? ['/parts'] : isOneOf(guides) ? ['/docs/start'] : [];
    expect(Array.from(bar.matchAll(/href="([^"]+)" aria-current="(?:page|true)"/g), ([, address]) => address)).toEqual(here);
  });

  test('the bottom leads to every kind of part, every guide and the project, and has a word to type over', () => {
    const foot = /<footer>[^]*?<\/footer>/.exec(html)[0];
    const links = Array.from(foot.matchAll(/ href="([^"]+)"/g), ([, address]) => address);
    const kinds = new Set(parts.map(({group}) => `/parts#${group.toLowerCase().replaceAll(' ', '-')}`));
    expect(links).toEqual(expect.arrayContaining([...kinds, ...guides.map(({name}) => `/docs/${name}`), '/changelog', '/llms.txt', '/#pro', 'https://github.com/navedux/slashtui/issues', 'https://www.npmjs.com/package/slashtui']));
    expect(foot).toMatch(/<input type="text" name="word"[^>]* aria-label="[^"]+"/);
    expect(foot).toMatch(/data-part="dot-title"[^>]* data-options="[^"]*slashui/);
    expect(textIn(foot)).toContain('npx slashtui');
    // Small phones have no room for the theme in the bar.
    expect(Array.from(foot.matchAll(/ data-do="([^"]+)"/g), ([, job]) => job)).toEqual(['theme', 'still']);
  });

  test('every link and every place it points to is there', () => {
    const ids = file => new Set(Array.from(readFileSync(file, 'utf8').matchAll(/ id="([^"]+)"/g), ([, id]) => id));
    // The address search engines should keep is the one link that has to be whole.
    const links = new Set(Array.from(html.replace(/<link rel="canonical"[^>]*>/, '').matchAll(/ (?:href|src)="([^"]+)"/g), ([, link]) => link));
    expect(links.size).toBeGreaterThan(5);
    for (const link of links) {
      expect(link, page).not.toMatch(/^https?:\/\/slashui\.dev/); // or nobody could look at it before it's online
      if (/^(?:https?:|data:)/.test(link)) continue;
      const [path, place] = link.split('#');
      const file = path ? fileFor(path) : join(folder, page);
      expect(file, `${link} on ${page}`).toBeTruthy();
      if (place) expect(ids(file), `${link} on ${page}`).toContain(place);
    }
  });

  test('every tag is closed, every id is there once, and nothing is missing in the text', () => {
    const open = [];
    for (const {tag, name, isEnd, isEmpty} of tagsIn(html)) {
      if (isEmpty) continue;
      if (!isEnd) open.push(name);
      else expect(open.pop(), `${tag} on ${page}`).toBe(name);
    }
    expect(open).toEqual([]);
    const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), ([, id]) => id);
    expect(ids.length).toBe(new Set(ids).size);
    // Code may say undefined, sentences and links may not.
    expect(html.replaceAll(/<code\b[^]*?<\/code>| data-use="[^"]*"/g, '')).not.toMatch(/undefined|\[object|NaN/);
  });

  test('has a title, one heading of the first order, and says what it is about', () => {
    expect(html).toMatch(/^<!doctype html>\n<html lang="en" data-theme="slash">/);
    expect(html).toMatch(/<title>[^<]{5,70}<\/title>/);
    // Search results cut what is longer.
    expect(entitiesIn(/<meta name="description" content="([^"]+)">/.exec(html)[1]).length).toBeLessThanOrEqual(160);
    expect(html).toMatch(/<meta name="description" content="[^"]{40,}">/);
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    const heading = textIn(/<h1\b[^>]*>([^]*?)<\/h1>/.exec(html)[1]);
    expect(heading).toMatch(/^[A-Za-z]/);
    expect(heading.length).toBeLessThan(80); // words, and no picture made of letters
  });

  test('a copy button stands next to what it copies', () => {
    for (const [, block] of html.matchAll(/<div class="copy(?: line)?">([^]*?)<\/div>/g)) {
      expect(block).toMatch(/^<(?:code|pre)\b/);
      expect(textIn(block).trim().length).toBeGreaterThan(8);
      expect(block.match(/<button type="button" class="js" data-copy/g)).toHaveLength(1);
    }
    expect(html.match(/data-copy/g)?.length).toBe(html.match(/<div class="copy(?: line)?">/g)?.length);
  });
});

describe('the logo', () => {
  const logos = html => html.match(/<svg class="dial"[^>]*>/g) ?? [];

  test('every page shows it once, at the top', () => {
    for (const page of pages.filter(page => page !== '404.html')) expect(logos(read(page)), page).toHaveLength(1);
    expect(read('docs/select.html')).toMatch(/<a class="logo" href="\/"><svg class="dial"[^]*?<\/svg><span>slashui<\/span><\/a>/);
    expect(read('index.html')).toMatch(/<header class="top">\s*<a class="logo" href="\/"><svg class="dial"/);
  });

  test('it never gets in the way of the words', () => {
    for (const page of pages) for (const logo of logos(read(page))) expect(logo, page).toContain('aria-hidden="true"');
  });

  test('the slash is missing on a page that is missing', () => {
    const all = read('404.html').split('<svg class="dial"').slice(1).map(rest => rest.split('</svg>')[0]);
    expect(all.map(logo => logo.includes('class="turn"'))).toEqual([true, false]);
  });

  test('the tab has it too, without a colour', () => {
    const icon = read('icon.svg');
    expect(icon.match(/rotate\(/g)).toHaveLength(7); // the slash and the six marks beside it
    expect([...new Set(icon.match(/#[\da-f]{6}/gi))].every(color => new Set(color.slice(1).match(/../g)).size === 1)).toBe(true);
  });
});

describe('for search engines', () => {
  const found = pages.filter(page => page !== '404.html');

  test.each(found)('%s names its one address, and has a picture for when someone shares it', page => {
    const html = read(page);
    expect(html).toContain(`<link rel="canonical" href="${addressOf(page)}">`);
    expect(meta(html, 'og:url')).toBe(addressOf(page));
    expect(meta(html, 'og:title')).toBe(entitiesIn(/<title>([^<]+)<\/title>/.exec(html)[1]));
    expect(meta(html, 'og:description')).toBe(meta(html, 'description'));
    expect(meta(html, 'twitter:card')).toBe('summary_large_image');
    const picture = meta(html, 'og:image');
    expect(picture).toMatch(/^https:\/\/slashui\.dev\//);
    const bytes = readFileSync(join(folder, picture.replace('https://slashui.dev/', '')));
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([meta(html, 'og:image:width'), meta(html, 'og:image:height')].map(Number));
  });

  test('a page for wrong links has no address of its own', () => {
    expect(read('404.html')).not.toMatch(/rel="canonical"|og:url/);
  });

  test('the sitemap has every page once, and robots.txt lets everyone in and names it', () => {
    const listed = Array.from(read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g), ([, address]) => address);
    expect(listed.toSorted()).toEqual(found.map(addressOf).toSorted());
    expect(read('robots.txt')).toBe('User-agent: *\nAllow: /\n\nSitemap: https://slashui.dev/sitemap.xml\n');
  });

  test('the Markdown copy of a page says which page it is a copy of', () => {
    expect(read('_headers')).toContain('/docs/*.md\n  Link: <https://slashui.dev/docs/:splat>; rel="canonical"\n');
  });

  test('no two pages have the same title or description', () => {
    for (const name of ['og:title', 'description']) expect(new Set(pages.map(page => meta(read(page), name))).size, name).toBe(pages.length);
  });

  test('every page has the words people search for, in its title and where a visitor reads them', () => {
    expect(Object.keys(titles).toSorted()).toEqual([...parts, ...guides].map(({name}) => name).toSorted());
    for (const {name} of parts) {
      const html = read(`docs/${name}.html`);
      expect(meta(html, 'og:title'), name).toContain(titles[name]);
      expect(textIn(/<h1\b[^>]*>([^]*?)<\/h1>/.exec(html)[1]), name).toContain(titles[name]);
    }
    for (const {name} of guides) expect(meta(read(`docs/${name}.html`), 'og:title'), name).toContain(titles[name]);
    expect(textIn(/<h1\b[^>]*>([^]*?)<\/h1>/.exec(read('index.html'))[1])).toBe('slashui, a terminal UI library for Ink and React.');
    for (const name of ['og:title', 'description']) expect(meta(read('index.html'), name), name).toContain('terminal UI components');
  });

  test('says what it is, that it costs nothing, and where a page stands, and makes up no stars', () => {
    const [site, app] = dataIn(read('index.html')).flatMap(data => data['@graph']);
    expect(site).toMatchObject({'@type': 'WebSite', name: 'slashui', url: 'https://slashui.dev/'});
    expect(app).toMatchObject({'@type': 'SoftwareApplication', name: 'slashui', offers: {price: 0}});
    expect(app).not.toHaveProperty('aggregateRating');
    const trail = page => dataIn(read(page))[0].itemListElement.map(({position, name, item}) => [position, name, item]);
    expect(trail('docs/loader.html')).toEqual([[1, 'slashui', 'https://slashui.dev/'], [2, 'Components', 'https://slashui.dev/parts'], [3, 'Loader', undefined]]);
    expect(trail('docs/keys.html')).toEqual([[1, 'slashui', 'https://slashui.dev/'], [2, 'Guides', 'https://slashui.dev/docs/start'], [3, 'Keys and focus', undefined]]);
  });

  test('a comparison says when it was checked, and links to everyone in it', () => {
    const html = read('docs/react-tui-libraries.html');
    expect(textIn(html)).toMatch(/Checked on \d+ [A-Z][a-z]+ \d{4}/);
    for (const name of ['vadimdemedes/ink', 'vadimdemedes/ink-ui', 'shadcn-labs/termcn', 'kamlesh723/InkUI', 'Karanjot786/TermUI', 'anomalyco/opentui']) expect(html).toContain(`href="https://github.com/${name}"`);
  });
});

describe.each(parts)('the page of $name', part => {
  const html = read(`docs/${part.name}.html`);
  const text = textIn(html);

  test('has the command, the example, every prop and type, every key, and what a log gets', () => {
    expect(text).toContain(`npx shadcn@latest add https://slashui.dev/r/${part.name}.json`);
    expect(text).toContain(part.example.code.trim());
    for (const {props} of part.components) {
      for (const {name, type, doc = '', default: value} of props) {
        expect(text).toContain(name);
        expect(text).toContain(type);
        expect(text).toContain(doc.replaceAll('`', ''));
        if (value) expect(text).toContain(value);
      }
    }
    for (const {code} of part.types) expect(text).toContain(code);
    for (const {keys, does} of part.keys) {
      expect(text).toContain(does.replaceAll('`', ''));
      expect(text).toContain(keysInWords(keys).split(', ')[0]);
    }
    expect(text).toContain(part.log.replaceAll('`', ''));
  });

  test('shows it at three widths, in every theme, with its states and the way to its Markdown', () => {
    expect(html).toContain(`data-part="${part.name}"`);
    for (const {name} of themes) expect(html).toMatch(new RegExp(`<input type="radio"[^>]* value="${name}"`));
    for (const columns of [48, 80, 120]) expect(html).toMatch(new RegExp(`<input type="radio"[^>]* value="${columns}"`));
    expect(text).toContain('Nothing to choose');
    expect(html).toContain(`href="/docs/${part.name}.md"`);
    expect(text).toContain('an <answer>');
  });
});

test('without its script a page still shows a picture of the part, and nothing to press that does nothing', () => {
  const html = read('docs/select.html');
  expect(html).toContain('<span class="c-accent">done</span>');
  for (const [form] of html.matchAll(/<form\b[^>]*>/g)) expect(form).toContain('js');
});

test('without its script the first page shows no switch, slider or keyboard that does nothing', () => {
  const dead = [];
  const open = [false];
  for (const {tag, name, isEnd, isEmpty} of tagsIn(read('index.html'))) {
    if (isEnd) {
      open.pop();
      continue;
    }
    const waits = open.at(-1) || name === 'dialog' || /class="(?:[^"]* )?js[ "]/.test(tag);
    if (/^(?:input|button|canvas)$/.test(name) && !waits) dead.push(tag);
    if (!isEmpty) open.push(waits);
  }
  expect(dead).toEqual([]);
});

test('in high contrast no word has the colour of what is under it', () => {
  const [, block] = /\[data-theme="high-contrast"\]\{([^}]*)\}/.exec(read('style.css'));
  const colors = Object.fromEntries(block.split(';').map(one => /^(?:--)?([\w-]+):(.*)$/.exec(one).slice(1)));
  const under = band => (colors[band] === 'transparent' ? 'var(--ground)' : colors[band]);
  for (const [words, band] of [['onBand', 'addBand'], ['onBand', 'selectionBand'], ['accent', 'selectionBand'], ['muted', 'selectionBand'], ['onAccent', 'accentBand']]) expect(colors[words], `${words} on ${band}`).not.toBe(under(band));
});

test('the slanted ends of a button have the colour of the button', () => {
  // They are characters, so a recording gives them a text colour. Without one they are white.
  const bands = Array.from(read('style.css').matchAll(/\.b-(\w+)\{background:/g), ([, role]) => role);
  expect(bands).toContain('selectionBand');
  for (const role of bands) expect(read('style.css'), role).toContain(`.c-${role}{color:var(--${role})}`);
});

test('says what it is and why, and never talks about something to pay for', () => {
  const text = textIn(read('index.html'));
  expect(text).toContain('a terminal UI library');
  expect(text).toContain('free and open source, no account.');
  expect(text).toContain(`${parts.length} parts for agents, charts and motion.`);
  // The owner's exception, 29 December: a waitlist at the end of the first page. No price, and nowhere else.
  for (const page of pages) {
    const html = read(page).replace(/<section class="s" id="pro">[^]*?<\/section>/, page === 'index.html' ? '' : '$&');
    expect(textIn(html)).not.toMatch(/\bslashui pro\b|\bpricing\b/i);
  }
});

test('the waitlist is the last thing on the first page, asks for one address, and says what happens with it', () => {
  const html = read('index.html');
  const section = /<section class="s" id="pro">[^]*?<\/section>/.exec(html)[0];
  expect(html.slice(html.indexOf(section) + section.length)).toMatch(/^\s*<\/main>/);
  expect(section).toMatch(/<label for="waitlist-email">email<\/label>\s*<input type="email" id="waitlist-email" name="email" [^>]*required/);
  expect(section).toMatch(/<input type="email"[^>]* autocomplete="email"/);
  expect(section.match(/ required/g)).toHaveLength(1);
  const text = textIn(section);
  expect(text).toContain(`the ${parts.length} parts stay free`);
  expect(text).toContain('one email when it is ready');
  expect(text).not.toMatch(/[$€₹]|\d+ ?(?:usd|dollar)/i);
  // Whoever fills in what nobody can see is a robot.
  expect(section).toMatch(/<div hidden>\s*<input[^>]*name="leave_empty"[^>]*tabindex="-1"/);
  // Without the script the browser would send the form itself, with the address in the link of the page.
  expect(section).toMatch(/<button type="submit"[^>]* disabled>/);
  expect(read('site.js')).toContain("one('[data-waitlist] button')?.removeAttribute('disabled');");
});

test('the bar at the top stays there, and a place someone jumps to stops under it', () => {
  const css = read('style.css');
  expect(css).toMatch(/\.top \{[^}]*position: sticky;[^}]*top: 0;/);
  expect(css).toMatch(/html \{[^}]*scroll-padding-top: calc\(var\(--bar\)/);
});

test('the number of stars comes from GitHub, once in ten minutes at most, and nobody hears which page asked', async () => {
  const memory = new Map();
  const asked = [];
  const answering = (ok, stars) => async (address, {referrerPolicy}) => (asked.push([address, referrerPolicy]), {ok, json: async () => ({stargazers_count: stars})});
  expect(await countStars(memory, {send: answering(true, 2), now: 1000})).toBe(2);
  expect(asked).toEqual([['https://api.github.com/repos/navedux/slashtui', 'no-referrer']]);
  expect(await countStars(memory, {send: answering(true, 3), now: 600_999})).toBe(2);
  expect(asked).toHaveLength(1);
  expect(await countStars(memory, {send: answering(true, 3), now: 601_000})).toBe(3);
  // GitHub says no to someone who asks too often. The last number stays, and without one there is none.
  for (const failing of [answering(false), answering(true, 'many'), async () => { throw new TypeError('offline'); }]) {
    expect(await countStars(memory, {send: failing, now: 9_000_000})).toBe(3);
    expect(await countStars(new Map(), {send: failing})).toBeUndefined();
  }
});

test('a big number is short', () => {
  expect([0, 2, 940, 1234, 56_180, 132_000].map(shortNumber)).toEqual(['0', '2', '940', '1.2k', '56.2k', '132k']);
});

test('joining says how it went, in words', async () => {
  const sent = [];
  const answering = status => async (path, {method, headers, body}) => (sent.push([path, method, headers['content-type'], JSON.parse(body)]), {status});
  const form = {email: 'ada@example.com', wants: 'a deploy console', leave_empty: ''};
  expect(await joinList(form, answering(200))).toEqual({isIn: true, text: 'you are on the list.'});
  expect(sent).toEqual([['/api/waitlist', 'POST', 'application/json', form]]);
  expect(await joinList(form, answering(400))).toEqual({isIn: false, field: 'email', text: 'this does not look like an email address.'});
  expect(await joinList(form, answering(429))).toEqual({isIn: false, text: 'that was a lot of tries. wait a minute, then send it again.'});
  for (const failing of [answering(503), answering(404), async () => { throw new TypeError('offline'); }]) expect(await joinList(form, failing)).toEqual({isIn: false, text: 'it did not arrive. what you typed is still here, so try again.'});
});

test('under the screen stand one sentence, one button, one command and one running part, and nothing to pick from', () => {
  const html = read('index.html');
  const under = html.slice(html.indexOf('class="two"'), html.indexOf('id="same"'));
  expect(under.match(/class="hl"/g)).toHaveLength(1);
  const [, address, label] = /<a class="hl" href="([^"]+)">([^]*?)<\/a>/.exec(under);
  expect(address).toBe('https://github.com/navedux/slashtui');
  expect(textIn(label)).toBe('star on GitHub');
  expect(Array.from(under.matchAll(/<div class="copy line"><code>([^<]+)<\/code>/g), ([, line]) => line)).toEqual(['npx slashtui']);
  expect(under).not.toMatch(/type="radio"|data-turn/);
  expect(Array.from(under.matchAll(/data-part="([^"]+)"/g), ([, name]) => name)).toEqual(['agent-turn']);
  // It starts full and waits for an answer, so nothing in it grows or jumps.
  expect(under).toMatch(/data-part="agent-turn"[^>]* data-hold="[^"]*window[^"]*settle/);
  // And a visitor can give that answer, with a keyboard or without one.
  expect(under).toMatch(/role="application" tabindex="0" data-takes-keys/);
  expect(Array.from(under.matchAll(/data-key="([^"]+)"/g), ([, key]) => key)).toEqual(['left', 'right', 'up', 'down', 'enter', 'esc']);
});

test('the command that copies a line for an agent takes the one that names a part', () => {
  const [, place] = /name: 'copy',[^]*?copyBeside\(one\('([^']+) \.copy button'\)\)/.exec(readFileSync(join(folder, 'site.js'), 'utf8'));
  const html = read('index.html');
  const after = html.slice(html.indexOf(`id="${place.slice(1)}"`));
  expect(/<div class="copy line"><code>([^<]+)</.exec(after)[1]).toBe('Read https://slashui.dev/llms.txt and add diff-approval to this app.');
  // The line is far down the page, so the screen says which part it was.
  expect(readFileSync(join(folder, 'site.js'), 'utf8')).toContain("'copied: add diff-approval'");
});

test('the first page starts with a screen that takes commands, and has the name as text for whoever gets no screen', () => {
  const html = read('index.html');
  const [screen] = /<div class="tube js"[^]*?<\/form>\s*<\/div>/.exec(html);
  expect(html.indexOf(screen)).toBeLessThan(html.indexOf('class="two"'));
  expect(screen).toMatch(/<canvas aria-hidden="true"/);
  expect(screen).toMatch(/<input type="text"[^>]* role="combobox" aria-label="[^"]+"[^>]* aria-controls="commands"/);
  expect(screen).toContain('<ul class="sr" role="listbox" id="commands"');
  // The picture in characters stays, for a browser without scripts or without a graphics card.
  expect(html).toContain('<div class="mark"');
  expect(read('style.css')).toContain('html[data-js]:not([data-flat]) .hero .mark { display: none; }');
  expect(html).toContain('<link rel="modulepreload" href="/tube.js">');
  expect(existsSync(join(folder, 'tube.js'))).toBe(true);
  for (const page of pages) if (page !== 'index.html') expect(read(page), page).not.toContain('tube');
});

test('the first page says where you add a part that a project needs no Tailwind and no web app', () => {
  const text = textIn(read('index.html'));
  expect(text.slice(text.indexOf('Add one'))).toContain('no Tailwind, no web app, no components.json');
});

test('the command stands above the part, so nobody has to look for it', () => {
  for (const {name} of parts) {
    const html = read(`docs/${name}.html`);
    const at = html.indexOf(`r/${name}.json</code>`);
    expect(at, name).toBeGreaterThan(html.indexOf('<h1'));
    expect(at, name).toBeLessThan(html.indexOf('data-main'));
  }
});

test('numbers to choose from go up, and the usual one is on', () => {
  const [, row] = /<span>height<\/span>(<div class="tabs[^]*?<\/div>)/.exec(read('docs/usage-chart.html'));
  expect(Array.from(row.matchAll(/value="(\d+)"( checked)?/g), ([, value, on]) => [value, Boolean(on)])).toEqual([['5', false], ['8', true], ['12', false]]);
});

test('compares with git the way git looks, in its colours', () => {
  const [, bare] = /<pre class="bare">([^]*?)<\/pre>/.exec(read('index.html'));
  expect(bare).toContain('<span class="c-danger">-export async function charge(cart) {</span>');
  expect(bare).toContain('<span class="c-success">+export async function charge(cart, tries = 1) {</span>');
});

test('a phone is told what works on a phone', () => {
  for (const page of pages) for (const [, words, text] of read(page).matchAll(/<b class="(js[^"]*)">([^<]+)<\/b>/g)) if (/click|type/.test(text)) expect(words, `${text} on ${page}`).toContain('typed');
  expect(read('docs/select.html')).toContain('use the keys under it.');
});

test.each([['agent-turn', ['index.html', 'parts.html', 'docs/agent-turn.html']], ['deploy', ['parts.html', 'docs/deploy.html']]])('%s can be answered wherever it runs', (part, places) => {
  for (const page of places) {
    const running = Array.from(read(page).matchAll(new RegExp(`data-part="${part}"[^>]*>`, 'g')), ([tag]) => tag);
    expect(running.length, page).toBeGreaterThan(0);
    for (const tag of running) expect(tag, page).toContain('data-takes-keys');
  }
});

test('a deploy has room for its longest ending from the start', () => {
  for (const page of ['parts.html', 'docs/deploy.html']) {
    const [, rows, stills] = /data-part="deploy" data-rows="([^"]+)"([^]*?)<div class="touch/.exec(read(page));
    expect(rows, page).toBe(`${tallest.deploy} ${tallest.deploy}`);
    for (const still of stills.split('class="still').slice(1)) expect(still.match(/<div>/g), page).toHaveLength(tallest.deploy);
  }
});

test('on a phone the edit has room for all its lines from the start', () => {
  const html = read('index.html');
  const [, rows, small] = /data-part="diff-approval" data-rows="(\d+) [^"]+"[^]*?class="still small"([^]*?)class="still normal"/.exec(html.slice(html.indexOf('id="same"')));
  // So many the real part takes at 40 columns, see live.test.mjs.
  expect(rows).toBe('21');
  expect(small.match(/<div>/g)).toHaveLength(21);
});

test('a command that goes to a place on the first page finds it', () => {
  const places = Array.from(read('site.js').matchAll(/goTo\('#([^']+)'\)/g), ([, id]) => id);
  expect(places.length).toBeGreaterThan(2);
  for (const id of places) expect(read('index.html')).toContain(` id="${id}"`);
});

test('the way out it names is the one that works', () => {
  expect(read('docs/split-pane.html')).toContain('Shift+Tab leaves it');
  expect(read('docs/select.html')).toContain(' Tab leaves it');
});

test('a part page also has the code for the look someone picks', () => {
  expect(read('docs/select.html')).toContain('data-theme-code');
});

test('one page has every part, by name and by what it is for', () => {
  const html = read('parts.html');
  for (const {name, line} of parts) {
    expect(html).toContain(`href="/docs/${name}"`);
    expect(textIn(html)).toContain(line.replaceAll('`', ''));
  }
});

test('the finders know the words people bring from the web', () => {
  for (const page of ['index.html', 'docs/start.html']) for (const {name, words} of parts) expect(read(page)).toMatch(new RegExp(`<li role="none" data-words="[^"]*${words.toLowerCase()}"><a role="option" [^>]*href="/docs/${name}">`));
});

test('every page counts its visits once, without cookies, and not for people who ask not to be tracked', () => {
  for (const page of pages) {
    const counters = Array.from(read(page).split('</head>')[0].matchAll(/<script [^>]*tracwell[^>]*>/g), ([tag]) => tag);
    expect(counters, page).toEqual([expect.stringMatching(/ defer .* data-collection-mode="private" data-respect-do-not-track="true"/)]);
  }
});

test('what the script loads is there, and so is the picture on npm', () => {
  const loaded = Array.from(read('site.js').matchAll(/ from '\.\/([^']+)'/g), ([, file]) => file);
  expect(loaded).toContain('code.js');
  for (const file of [...loaded, 'readme-light.svg', 'readme-dark.svg']) expect(existsSync(join(folder, file)), file).toBe(true);
});

test('the typefaces come from the site itself, start loading with the page, and bring their licence', () => {
  const asked = Array.from(read('style.css').matchAll(/url\('([^']+)'\)/g), ([, path]) => path);
  expect(asked).toHaveLength(2);
  for (const path of asked) {
    expect(existsSync(join(folder, path)), path).toBe(true);
    for (const page of pages) expect(read(page)).toContain(`<link rel="preload" href="${path}" as="font" type="font/woff2" crossorigin>`);
  }
  expect(read('fonts/LICENSE.txt')).toContain('SIL OPEN FONT LICENSE');
});

test('a browser keeps the typefaces, so the next page does not start in another one', () => {
  expect(read('_headers')).toContain('/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n');
  // Kept for a year, so a new version needs a new name.
  for (const file of readdirSync(join(folder, 'fonts')).filter(name => name.endsWith('.woff2'))) expect(file).toMatch(/-\d+\.\d+\.\d+\.woff2$/);
});

test('one old recording is enough to record again', () => {
  const [clips, source] = ['clips', 'source'].map(name => join(mkdtempSync(join(tmpdir(), 'slashtui-recorded-')), name));
  mkdirSync(clips);
  mkdirSync(source);
  const at = (path, seconds) => {
    writeFileSync(path, '');
    utimesSync(path, seconds, seconds);
  };
  const isFresh = () => isRecorded([{name: 'select'}], clips, [source]);
  at(join(source, 'select.tsx'), 1000);
  expect(isFresh()).toBe(false); // nothing is there
  const files = ['select', 'mark'].map(name => join(clips, `${name}.json`));
  for (const file of files) at(file, 2000);
  at(join(clips, 'a-part-that-is-gone.json'), 1);
  expect(isFresh()).toBe(true);
  at(files[1], 999);
  expect(isFresh()).toBe(false);
});

describe('Markdown', () => {
  const html = text => markdownToHtml(text, {});
  test('a | in a table cell is no new cell, and code in one stays code', () => {
    expect(html('| a | b |\n|---|---|\n| `x \\| y` | <b> |')).toBe('<table><thead><tr><th scope="col">a</th><th scope="col">b</th></tr></thead><tbody><tr><td><code>x | y</code></td><td>&lt;b&gt;</td></tr></tbody></table>');
  });
  test('code, links and bold inside each other', () => {
    expect(html('See **[`a<b>`](https://slashui.dev/docs/select.md)**.')).toBe('<p>See <strong><a href="/docs/select"><code>a&lt;b&gt;</code></a></strong>.</p>');
  });
  test('a heading has a place to link to, and code a button to copy it', () => {
    expect(html('## What you need')).toBe('<h2 id="what-you-need">What you need</h2>');
    expect(html('```sh\nnpx a < b\n```')).toContain('npx a &lt; b');
    expect(html('```sh\nnpx a\n```')).toContain('data-copy');
  });
  test('something it does not know is an error, and not a hole in the page', () => {
    expect(() => html('![a picture](x.png)')).toThrow('![a picture]');
  });
});

describe('the server for this computer', () => {
  let site;
  beforeAll(async () => {
    site = await serve(folder, 0);
  });
  afterAll(() => site.close());
  const get = async path => {
    const response = await fetch(site.url + path);
    return [response.status, response.headers.get('content-type'), await response.text()];
  };

  test('finds a page without .html, and its Markdown', async () => {
    expect(await get('/')).toEqual([200, 'text/html; charset=utf-8', read('index.html')]);
    expect(await get('/docs/select')).toEqual([200, 'text/html; charset=utf-8', read('docs/select.html')]);
    expect((await get('/docs/select.md')).slice(0, 2)).toEqual([200, 'text/markdown; charset=utf-8']);
  });
  test('answers a wrong link with a page, and gives nothing from outside the folder', async () => {
    expect(await get('/docs/nope')).toEqual([404, 'text/html; charset=utf-8', read('404.html')]);
    expect((await get('/..%2f..%2f..%2f..%2fetc%2fhosts'))[0]).toBe(404);
  });
});
