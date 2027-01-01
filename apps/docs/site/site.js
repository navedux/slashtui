// Running the parts, changing them, copying and finding. Without this file every page still says and shows everything.
import {fillIn, markWidths, themeCode} from './code.js';
import {copy} from './copy.js';
import {countStars, shortNumber} from './stars.js';
import {joinList} from './waitlist.js';

const all = (selector, inside = document) => [...inside.querySelectorAll(selector)];
const one = (selector, inside = document) => inside.querySelector(selector);
const page = document.documentElement;

const status = one('.sr[role="status"]');
/** Says it to someone who can't see it change. */
const tell = text => {
  status.textContent = '';
  requestAnimationFrame(() => {
    status.textContent = text;
  });
};

/** What the browser remembers for us, if it does. */
const stored = {
  get(name) {
    try {
      return JSON.parse(localStorage.getItem(name));
    } catch {
      return null;
    }
  },
  set(name, value) {
    try {
      localStorage.setItem(name, JSON.stringify(value));
    } catch {}
  },
};

let engine;
/** The kit itself. It's as big as a picture, so it comes when something is about to run. */
const kit = () => (engine ??= import('/live/live.js'));

// --- the look of everything ---

const usualLook = {theme: 'slash', border: 'none', spinner: 'dots', density: 'comfortable'};
let look = {...usualLook, ...stored.get('look')};
const forKit = ({theme, accent, border, spinner, density}) => ({theme, accent: accent || undefined, border, spinner, density});
const themeNames = all('[data-look] [name="theme"]').map(({value}) => value);

async function setLook(change) {
  look = {...look, ...change};
  // Another accent changes its shades too, and the kit works those out.
  look.colors = {};
  if (look.accent) {
    const {dark} = (await kit()).themeOf(forKit(look));
    for (const [role, [color]] of Object.entries(dark)) if (String(color).startsWith('#')) look.colors[`--${role}`] = color;
  }
  page.removeAttribute('style');
  page.dataset.theme = look.theme;
  for (const [name, color] of Object.entries(look.colors)) page.style.setProperty(name, color);
  stored.set('look', look);
  showLook();
  for (const demo of demos) demo.setLook();
}

function showLook() {
  for (const label of all('[data-theme-name]')) label.textContent = look.theme.replace('-', ' ');
  for (const input of all('[data-look] input')) input.checked = input.value === (look[input.name] ?? '');
  const accent = one('[data-look] [name="accent"]:checked')?.ariaLabel;
  for (const place of all('[data-look-says]')) place.textContent = [look.theme.replace('-', ' '), look.accent && accent, look.border === 'none' ? 'no frame' : `${look.border} frame`, look.spinner, look.density].filter(Boolean).join(', ');
  for (const pre of all('[data-theme-code]')) showCode(pre, themeCode({...look, accent: look.accent || undefined}));
  const colors = getComputedStyle(page);
  for (const place of all('[data-color]')) place.textContent = colors.getPropertyValue(`--${place.dataset.color}`).trim();
  // On the page of a part, the code for the look is only there once it's another one.
  const isOwn = look.accent || Object.entries(usualLook).some(([name, value]) => look[name] !== value);
  for (const place of all('[data-own-look]')) place.hidden = !isOwn;
  document.dispatchEvent(new Event('look'));
}

/** Code with the kit's own colours for it. */
async function showCode(pre, code) {
  const {codeLines} = await kit();
  const lines = codeLines(code, 'tsx').flatMap((line, i) => [
    ...(i > 0 ? ['\n'] : []),
    ...line.map(({text, tone}) => (tone ? Object.assign(document.createElement('span'), {className: `c-${tone}`, textContent: text}) : text)),
  ]);
  pre.firstElementChild.replaceChildren(...lines);
}

const nextTheme = async () => {
  const names = themeNames.length > 0 ? themeNames : ['slash', 'midnight', 'paper', 'tokyo-night', 'catppuccin', 'gruvbox', 'nord', 'commander', 'phosphor', 'high-contrast'];
  await setLook({theme: names[(names.indexOf(look.theme) + 1) % names.length], accent: ''});
  tell(`Theme: ${look.theme}`);
};

const any = list => list[Math.floor(Math.random() * list.length)];
const shuffle = () => {
  const values = name => all(`[data-look] [name="${name}"]`).map(({value}) => value);
  return setLook({theme: any(values('theme').filter(name => name !== look.theme)), accent: any(values('accent')), border: any(values('border')), spinner: any(values('spinner'))});
};

// --- parts that run ---

const wantsStill = matchMedia('(prefers-reduced-motion: reduce)');
let isStill = wantsStill.matches || stored.get('still') === true;
/** Bigger text than this looks like a poster and not like a terminal. */
const most = 15;

function demoOn(element) {
  const {dataset} = element;
  const canvas = document.createElement('canvas');
  const takesKeys = 'takesKeys' in dataset;
  const [small, normal, narrow] = dataset.rows.split(' ').map(Number);
  let options = JSON.parse(dataset.options ?? '{}');
  let app;
  let isStarting = false;
  let isInView = false;
  // Someone who asked for less motion keeps the picture until they change or press something.
  let isAsked = false;
  let isBroken = false;
  const showPicture = () => {
    canvas.remove();
    delete dataset.live;
  };

  const measure = () => {
    const width = element.clientWidth;
    if ('fill' in dataset) {
      // The name at the top fills its place, without the empty cells around it.
      const isSmall = width < 560;
      const columns = markWidths[isSmall ? 0 : 1];
      const letters = columns - 6;
      canvas.style.setProperty('--letters', letters);
      return {columns, size: width / letters / 0.6, rows: isSmall ? small : normal};
    }
    if ('fit' in dataset) {
      // As many columns as there is room for. A part needs 40 of them, and 80 are a usual window.
      const columns = Math.min(80, Math.max(40, Math.floor(width / most / 0.6)));
      return {columns, size: Math.min(most, width / columns / 0.6), rows: columns < 48 ? narrow : columns < 60 ? small : normal};
    }
    const columns = Number(dataset.columns) || (width < 560 ? 48 : 80);
    const size = Math.min(most, width / (Number(dataset.most) || columns) / 0.6);
    return {columns, size, rows: columns === 48 ? small : columns === 80 ? normal : 1};
  };
  const foot = element.parentElement.parentElement.querySelector('.foot');
  const stand = element.closest('.edge') ?? element;
  /** The line under a part is as wide as its window, and says how big that is. */
  const showSize = rows => {
    const {columns, size} = measure();
    stand.style.setProperty('--letter', `${size * 0.6}px`);
    stand.style.setProperty('--wide', `${columns * size * 0.6}px`);
    for (const place of [element, foot]) if (place && rows) place.dataset.size = `${columns} × ${rows}`;
  };
  // Someone who can't see it hears what a key did, once they stop pressing.
  let speaking;
  const speak = given => {
    clearTimeout(speaking);
    speaking = setTimeout(() => {
      const words = hasFocus() && app?.said(given);
      if (words) tell(words.slice(0, 600));
    }, 300 + (app?.settling ?? 0));
  };
  const hasFocus = () => document.activeElement === element;
  const isWanted = () => hasFocus() || (isInView && !document.hidden && (!isStill || isAsked));

  const begin = () => {
    app.start();
    speak({all: true});
  };

  async function check() {
    if (!isWanted()) {
      const last = app;
      app = undefined;
      last?.stop();
      return;
    }
    if (app || isStarting || isBroken) return;
    isStarting = true;
    try {
      const {mount} = await kit();
      const next = await mount(canvas, {
        part: dataset.part,
        ...measure(),
        ...JSON.parse(dataset.hold ?? '{}'),
        options,
        look: forKit(look),
        still: isStill,
        onChange({rows}) {
          showSize(rows);
          if ('live' in dataset) return;
          element.append(canvas);
          dataset.live = '';
        },
        onKey: name => element.dispatchEvent(new CustomEvent('hit', {detail: name, bubbles: true})),
        onLeave: () => element.blur(),
        onFail(error) {
          console.error(error);
          showPicture();
          isBroken = true;
        },
      });
      app = next;
      if (hasFocus()) begin();
    } catch (error) {
      console.error(error); // the picture stays
      return;
    } finally {
      isStarting = false;
    }
    if (!isWanted()) check();
  }

  let last = '';
  new ResizeObserver(() => {
    const next = measure();
    const now = `${next.columns} ${next.size}`;
    if (now === last) return;
    last = now;
    // Its picture has other letters, so its room is kept from the start.
    if ('fit' in dataset) element.style.minHeight = `${next.rows * Math.round(next.size * 1.34)}px`;
    // How many rows it takes at any other width is only known once it runs.
    showSize(('fit' in dataset || [48, 80].includes(next.columns)) && next.rows);
    if (app) app.setColumns(next.columns, next.size, next.rows);
    // Out of sight it's off, and what it drew last has the old width.
    else showPicture();
  }).observe(element);
  new IntersectionObserver(
    entries => {
      isInView = entries.at(-1).isIntersecting;
      check();
    },
    {rootMargin: '120px 0px'},
  ).observe(element);
  document.addEventListener('visibilitychange', check);

  if (takesKeys) {
    element.addEventListener('focus', () => {
      if (app) begin();
      else check();
    });
    element.addEventListener('blur', () => {
      app?.leave();
      check();
    });
    element.addEventListener('keydown', event => {
      // Tab gets someone out, unless the part needs it right now. Shift+Tab always does.
      if (event.key === 'Tab' && (event.shiftKey || !app?.takesTab)) return;
      if (!app?.key(event)) return;
      event.preventDefault();
      event.stopPropagation();
      speak();
    });
  }

  const ask = () => {
    isAsked = true;
    return check();
  };
  return {
    element,
    check,
    async press(name) {
      // From further down the page it comes into view first, or nobody would see what the key did.
      element.focus({preventScroll: isInView});
      for (let i = 0; !(app && isInView) && i < 100; i++) await new Promise(done => setTimeout(done, 50));
      app?.press(name);
      speak();
    },
    setLook() {
      if (app) app.setLook(forKit(look));
      else ask();
    },
    setOptions(next) {
      options = next;
      if (app) app.setOptions(next);
      else ask();
    },
    setColumns(columns, {isSliding = false} = {}) {
      dataset.columns = columns;
      const next = measure();
      last = `${next.columns} ${next.size}`;
      if (app) app.setColumns(next.columns, next.size, isSliding ? undefined : next.rows);
      else ask();
    },
    /** Motion was stopped, or may start again. */
    async restart() {
      const last = app;
      app = undefined;
      await last?.stop();
      if (isStill) showPicture();
      check();
    },
  };
}

const demos = all('.demo[data-part]').map(demoOn);
/** The part in there. Where several take turns, the one that shows. */
const demoIn = element => demos.find(demo => element?.contains(demo.element) && demo.element.checkVisibility());

// --- choosing ---

/** `true`, `5` and `dots` all come out of a page as text. */
const valueOf = ({type, value}) => (type === 'text' ? value : value === 'true' ? true : value === 'false' ? false : value !== '' && !Number.isNaN(Number(value)) ? Number(value) : value);

function changeOwn(form) {
  const chosen = Object.fromEntries(all('input', form).filter(input => input.name !== 'columns' && (input.type === 'text' || input.checked)).map(input => [input.name, valueOf(input)]));
  demoIn(form.closest('article')).setOptions(chosen);
  const pre = one('[data-use]');
  showCode(pre, fillIn(pre.dataset.use, chosen));
}

addEventListener('input', ({target}) => {
  if (target.form && 'waitlist' in target.form.dataset) showWrong(target.form, {text: ''});
  else if (target.name === 'edge') {
    showEdge(target);
    demoIn(target.closest('.edge')).setColumns(Number(target.value), {isSliding: true});
  } else if (target.name === 'columns') demoIn(target.closest('article')).setColumns(target.value);
  else if (target.closest('[data-own]')) changeOwn(target.closest('[data-own]'));
  else if (target.closest('[data-look]')) setLook({[target.name]: target.value, ...(target.name === 'theme' && {accent: ''})});
  else if (target.name === 'word') {
    const big = demoIn(target.closest('.word'));
    big.setOptions({...JSON.parse(big.element.dataset.options), ...(target.value.trim() && {children: target.value})});
  } else if (target.name === 'way') stored.set('way', (page.dataset.way = target.value));
  else for (const turn of all(`[data-turn="${target.name}"]`)) turn.classList.toggle('later', turn.dataset.value !== target.value);
});

// --- the waitlist ---

function showWrong(form, {field, text}) {
  one('.wrong', form).textContent = text;
  const {email} = form.elements;
  if (field) email.setAttribute('aria-invalid', 'true');
  else email.removeAttribute('aria-invalid');
}

async function sendWaitlist(form) {
  const button = one('button', form);
  if (button.disabled) return;
  const {email} = form.elements;
  const {isIn, ...wrong} = email.validity.valid ? await waitFor(button, () => joinList(Object.fromEntries(new FormData(form)))) : {field: 'email', text: 'this does not look like an email address.'};
  if (!isIn) {
    showWrong(form, wrong);
    if (wrong.field) email.focus();
    return;
  }
  // The page keeps its height, or everything would move under someone's eyes.
  form.parentElement.style.minHeight = `${form.parentElement.offsetHeight}px`;
  form.hidden = true;
  const after = one('[data-waitlist-after]');
  after.textContent = `${wrong.text} one email when it is ready, and nothing else.`;
  after.focus();
}
/** One press, one message: the button stays down until there's an answer. */
async function waitFor(button, work) {
  const words = one('span', button);
  const text = words.textContent;
  button.style.minWidth = `${button.offsetWidth}px`;
  words.textContent = 'sending…';
  button.disabled = true;
  try {
    return await work();
  } finally {
    button.disabled = false;
    words.textContent = text;
  }
}

addEventListener('submit', event => {
  event.preventDefault();
  if ('waitlist' in event.target.dataset) sendWaitlist(event.target);
});
// Off until now: without this script the browser would put the address in the link of the page.
one('[data-waitlist] button')?.removeAttribute('disabled');

// --- the window someone pulls at ---

const showEdge = input => {
  one('output', input.closest('.edge')).textContent = input.value;
};
for (const input of all('[name="edge"]')) {
  const stand = input.closest('.edge');
  // A phone has room for fewer columns before the text gets too small. home.css says how many.
  const most = Number(getComputedStyle(stand).getPropertyValue('--top')) || input.max;
  if (most < input.max) Object.assign(input, {max: most, value: most - 4});
  Object.assign(one('.demo', stand).dataset, {most: input.max, columns: input.value});
  for (const mark of all('.rule span', stand)) mark.hidden = Number(mark.textContent) > input.max;
  showEdge(input);
}

// --- buttons ---

const find = one('.find');
const word = one('input', find);
const rows = all('li', find);
let at = 0;
function showFound() {
  const asked = word.value.trim().toLowerCase();
  for (const row of rows) row.hidden = !row.dataset.words.includes(asked);
  const found = rows.filter(row => !row.hidden);
  at = Math.max(0, Math.min(at, found.length - 1));
  for (const row of rows) one('a', row).setAttribute('aria-selected', String(row === found[at]));
  if (found[at]) word.setAttribute('aria-activedescendant', one('a', found[at]).id);
  else word.removeAttribute('aria-activedescendant');
  one('p', find).textContent = found.length > 0 ? '' : 'nothing with that name. try "chart" or "agent".';
  found[at]?.scrollIntoView({block: 'nearest'});
  return found[at];
}
function openFind() {
  word.value = '';
  at = 0;
  find.showModal();
  showFound();
}
word.addEventListener('input', () => {
  at = 0;
  showFound();
});
word.addEventListener('keydown', event => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    at += event.key === 'ArrowDown' ? 1 : -1;
    showFound();
  } else if (event.key === 'Enter' && !event.isComposing) {
    const row = showFound();
    if (row) one('a', row).click();
  }
});
find.addEventListener('click', event => event.target === find && find.close());

const showStill = () => {
  for (const button of all('[data-do="still"]')) button.textContent = isStill ? 'start all motion' : 'stop all motion';
  page.toggleAttribute('data-still', isStill);
  document.dispatchEvent(new Event('still'));
};
/** The button says so for a moment. */
function showCopied(button) {
  button.dataset.done = '';
  tell('Copied');
  setTimeout(() => delete button.dataset.done, 1500);
}
const jobs = {
  theme: nextTheme,
  /** All of this page as text, the way an agent gets it. */
  async 'copy-page'(button) {
    const {href} = one('link[type="text/markdown"]');
    try {
      const text = fetch(href).then(answer => (answer.ok ? answer.blob() : Promise.reject(new Error(answer.status))));
      // Safari only lets us copy right after the click, so it gets the promise and waits for the text itself.
      await navigator.clipboard.write([new ClipboardItem({'text/plain': text.then(blob => new Blob([blob], {type: 'text/plain'}))})]);
      showCopied(button);
    } catch {
      location.assign(href);
    }
  },
  find: openFind,
  shuffle,
  still() {
    isStill = !isStill;
    stored.set('still', isStill);
    showStill();
    tell(isStill ? 'Motion is off' : 'Motion is on');
    for (const demo of demos) demo.restart();
    tube?.restart();
  },
};

/** Copies what stands next to a copy button, and says how it went. */
async function copyBeside(button) {
  const isCopied = await copy(one('code', button.parentElement), {clipboard: navigator.clipboard, selection: getSelection()});
  if (!isCopied) {
    tell('Press ctrl+c to copy it');
    return false;
  }
  showCopied(button);
  return true;
}

// --- the screen at the top of the first page ---

let tube;
const glass = one('.tube');
if (glass) {
  // Without a graphics card the name in characters stands there, and the slash opens the search.
  const showFlat = () => {
    tube = undefined;
    glass.remove();
    page.dataset.flat = '';
  };
  const goTo = id => () => {
    document.activeElement.blur();
    one(id).scrollIntoView();
  };
  const commands = [
    {name: 'theme', text: 'put the next theme on everything', run: () => (nextTheme(), `theme: ${look.theme}`)},
    {name: 'surprise', text: 'any theme, any frame, any spinner', run: () => (shuffle(), `theme: ${look.theme}`)},
    {
      name: 'copy',
      text: 'copy the line for your agent',
      run: async () => ((await copyBeside(one('#add .copy button'))) ? 'copied: add diff-approval' : 'press ctrl+c to copy it'),
    },
    {name: 'parts', text: `all ${one('.top nav i').textContent} parts`, run: () => location.assign('/parts')},
    {name: 'agents', text: 'parts for coding agents', run: goTo('#agents')},
    {name: 'charts', text: 'charts in characters', run: goTo('#charts')},
    {name: 'motion', text: 'spinners, and other things that move', run: goTo('#motion')},
  ];
  const known = rows.map(row => {
    const link = one('a', row);
    return {name: link.id.replace('find-', ''), text: link.lastElementChild.textContent, words: row.dataset.words, run: () => location.assign(link.href)};
  });
  import('/tube.js')
    .then(({tubeOn}) => tubeOn(glass, {commands, parts: known, tell, isStill: () => isStill, onFail: showFlat}))
    .then(it => (tube = it))
    .catch(error => {
      console.error(error);
      showFlat();
    });
}

addEventListener('click', ({target}) => {
  if (target.closest?.('.word .mark')) one('.word input').focus();
  const button = target.closest?.('button');
  if (!button) return;
  if ('copy' in button.dataset) copyBeside(button);
  else if (button.dataset.cap === 'ctrl') button.toggleAttribute('data-down');
  else if (button.dataset.key) {
    // A mouse presses one key at a time, so ctrl stays down until the next one.
    const ctrl = one('.cap[data-down]');
    delete ctrl?.dataset.down;
    demoIn(button.closest('.stage') ?? button.closest('.hands') ?? button.closest('article'))?.press(`${ctrl ? 'ctrl+' : ''}${button.dataset.key}`);
  } else jobs[button.dataset.do]?.(button);
});
// A press on a key of the page must not take the keys away from the part.
addEventListener('pointerdown', event => event.target.closest?.('[data-key], .cap') && event.preventDefault());

addEventListener('keydown', event => {
  const {key, target} = event;
  if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === 'k') {
    event.preventDefault();
    return find.open ? find.close() : openFind();
  }
  if (event.metaKey || event.ctrlKey || event.altKey || find.open || /^(?:text|search)$/.test(target.type)) return;
  if (key === '/') {
    event.preventDefault();
    if (tube?.isInView) tube.ask('/');
    else openFind();
  } else if (key.toLowerCase() === 't') nextTheme();
});

// --- stars ---

function showStars(count) {
  const place = one('[data-stars]');
  place.parentElement.hidden = count === undefined;
  if (count === undefined) return;
  place.textContent = shortNumber(count);
  place.closest('a').setAttribute('aria-label', `star on GitHub, ${count} so far`);
}
if (stored.get('stars')) showStars(stored.get('stars').count);
countStars(stored).then(showStars);

showLook();
showStill();
for (const input of all('[name="way"]')) input.checked = input.value === (page.dataset.way ?? 'command');

// --- the row of kinds ---

const kinds = one('.kinds > div');
if (kinds) {
  // On a phone it's longer than the window. The kind someone is at stays in view.
  addEventListener('scrollend', () => {
    const here = all('a', kinds).findLast(link => one(link.hash).getBoundingClientRect().top < innerHeight / 2);
    if (here) kinds.scrollTo({left: here.offsetLeft - 60});
  });
}

// --- the way to every page ---

const map = one('.map');
if (map) {
  const showHere = () => {
    const here = one('[aria-current]', map);
    if (here?.offsetTop > map.clientHeight - 200) map.scrollTop = here.offsetTop - 120;
  };
  map.addEventListener('toggle', showHere);
  // A place on this page is under the list.
  map.addEventListener('click', ({target}) => target.closest('[href^="#"]') && map.matches(':popover-open') && map.hidePopover());
  showHere();
}
