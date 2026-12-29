// Running the parts, changing them, copying and finding. Without this file every page still says and shows everything.
import {fillIn, markWidths, themeCode} from './code.js';
import {copy} from './copy.js';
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
  for (const label of all('[data-theme-name]')) label.textContent = `[${look.theme.replace('-', ' ')}]`;
  for (const input of all('[data-look] input')) input.checked = input.value === (look[input.name] ?? '');
  for (const pre of all('[data-theme-code]')) showCode(pre, themeCode({...look, accent: look.accent || undefined}));
  // On the page of a part, the code for the look is only there once it's another one.
  const isOwn = look.accent || Object.entries(usualLook).some(([name, value]) => look[name] !== value);
  for (const place of all('[data-own-look]')) place.hidden = !isOwn;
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
  const [small, normal] = dataset.rows.split(' ').map(Number);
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
    const columns = Number(dataset.columns) || (width < 560 ? 48 : 80);
    const size = Math.min(most, width / (Number(dataset.most) || columns) / 0.6);
    return {columns, size, rows: columns === 48 ? small : columns === 80 ? normal : 1};
  };
  /** The line under a part is as wide as its window, and says how big that is. */
  const showSize = rows => {
    const {columns, size} = measure();
    element.style.setProperty('--wide', `${columns * size * 0.6}px`);
    element.dataset.size = `${columns} × ${rows}`;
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
    showSize(next.rows);
    app?.setColumns(next.columns, next.size, next.rows);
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
      element.focus({preventScroll: true});
      for (let i = 0; !app && i < 100; i++) await new Promise(done => setTimeout(done, 50));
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
const demoIn = element => demos.find(demo => element?.contains(demo.element));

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
  else if (target.type === 'range') {
    const [demo] = demos.filter(({element}) => 'ruler' in element.dataset);
    showRuler(target);
    demo.setColumns(Number(target.value), {isSliding: true});
  } else if (target.name === 'columns') demoIn(target.closest('article')).setColumns(target.value);
  else if (target.closest('[data-own]')) changeOwn(target.closest('[data-own]'));
  else if (target.closest('[data-look]')) setLook({[target.name]: target.value, ...(target.name === 'theme' && {accent: ''})});
  else if (target.name === 'kind') for (const card of all('[data-kind]')) card.hidden = target.value !== '' && card.dataset.kind !== target.value;
  else {
    for (const turn of all(`[data-turn="${target.name}"]`)) turn.classList.toggle('later', turn.dataset.value !== target.value);
    // What there is to copy at the top is about the part that shows.
    if (target.name === 'hero') for (const name of all('[data-picked]')) name.textContent = target.value;
  }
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
/** One press, one message: the button rests until there's an answer. */
async function waitFor(button, work) {
  const text = button.textContent;
  Object.assign(button, {disabled: true, textContent: 'sending…'});
  try {
    return await work();
  } finally {
    Object.assign(button, {disabled: false, textContent: text});
  }
}

addEventListener('submit', event => {
  event.preventDefault();
  if ('waitlist' in event.target.dataset) sendWaitlist(event.target);
});

function showRuler(input) {
  const ruler = input.closest('.ruler');
  // The end of the bar is where the window ends.
  ruler.style.setProperty('--at', `${(input.value / input.max) * 100}%`);
  one('output', ruler).textContent = input.value;
}
/** Where someone puts the pointer on the ruler is where the window should end, whatever a slider thinks. */
function slideTo(event) {
  const input = event.currentTarget;
  const {left, width} = input.getBoundingClientRect();
  input.value = Math.round(((event.clientX - left) / width) * input.max);
  input.dispatchEvent(new Event('input', {bubbles: true}));
}
for (const input of all('.ruler input')) {
  // A phone has room for fewer columns before the text gets too small.
  if (innerWidth < 700) Object.assign(input, {max: 64, value: 48});
  const [demo] = demos.filter(({element}) => 'ruler' in element.dataset);
  demo.element.dataset.most = input.max;
  demo.element.dataset.columns = input.value;
  showRuler(input);
  input.addEventListener('pointerdown', event => {
    event.preventDefault();
    input.focus({preventScroll: true});
    input.setPointerCapture(event.pointerId);
    slideTo(event);
  });
  input.addEventListener('pointermove', event => input.hasPointerCapture(event.pointerId) && slideTo(event));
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
  for (const button of all('[data-do="still"]')) button.setAttribute('aria-pressed', String(isStill));
};
const jobs = {
  theme: nextTheme,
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
  button.dataset.done = '';
  tell('Copied');
  setTimeout(() => delete button.dataset.done, 1500);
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
      run: async () => ((await copyBeside(one('.two .copy button'))) ? 'copied. paste it to your agent' : 'press ctrl+c to copy it'),
    },
    {name: 'parts', text: `all ${rows.filter(row => one('a', row).lastElementChild.textContent !== 'guide').length} parts`, run: () => location.assign('/parts')},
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
  const button = target.closest?.('button');
  if (!button) return;
  if ('copy' in button.dataset) copyBeside(button);
  else if (button.dataset.key) demoIn(button.closest('.stage') ?? button.closest('article'))?.press(button.dataset.key);
  else jobs[button.dataset.do]?.();
});
// A press on a key of the page must not take the keys away from the part.
addEventListener('pointerdown', event => event.target.closest?.('.key') && event.preventDefault());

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

showLook();
showStill();
const here = one('.list [aria-current]');
const list = here?.closest('.list');
if (list && here.offsetTop > list.clientHeight - 80) list.scrollTop = here.offsetTop - 200;
