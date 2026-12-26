// Playing, copying, finding and switching. Without this file every page still says and shows everything.
import {copy} from './copy.js';
import {playerFor} from './player.js';

const all = (selector, inside = document) => [...inside.querySelectorAll(selector)];
const one = (selector, inside = document) => inside.querySelector(selector);
const wantsStill = matchMedia('(prefers-reduced-motion: reduce)');
const isSmall = matchMedia('(max-width: 640px)');

const loaded = new Map();
const load = name => {
  if (!loaded.has(name)) loaded.set(name, fetch(`/clips/${name}.json`).then(response => response.json()));
  return loaded.get(name);
};

// --- playing ---

const words = {still: 'Play', playing: 'Pause', paused: 'Play', over: 'Play again'};

/** A screen, and the button next to it. */
function playerOn(screen, button) {
  let clip;
  let isInView = false;
  const player = playerFor({
    clear: rows => screen.replaceChildren(...Array.from({length: rows}, () => Object.assign(document.createElement('div'), {textContent: ' '}))),
    draw: (row, html) => {
      screen.children[row].innerHTML = html || ' ';
    },
    say: state => {
      button.textContent = words[state];
    },
  });
  const tell = () => player.see(isInView && !document.hidden);
  document.addEventListener('visibilitychange', tell);
  button.addEventListener('click', () => clip && player.press());
  return {
    /** Another recording. It stands still for someone who asked for less motion, and the button plays it. */
    show(next, {play}) {
      clip = next;
      screen.style.setProperty('--columns', clip.columns);
      button.hidden = clip.frames.length < 2;
      player.show(clip);
      if (play && !button.hidden && !wantsStill.matches) player.play();
    },
    /** Runs `onFirst` the first time someone can see it. */
    watch(onFirst) {
      new IntersectionObserver(
        entries => {
          isInView = entries.at(-1).isIntersecting;
          tell();
          if (!isInView) return;
          onFirst?.();
          onFirst = undefined;
        },
        {threshold: 0.4},
      ).observe(screen);
    },
  };
}

for (const figure of all('[data-clip]')) {
  const columns = isSmall.matches ? 48 : 80;
  const screen = one(columns === 48 ? '.small' : '.normal', figure);
  one(columns === 48 ? '.normal' : '.small', figure).remove();
  screen.classList.remove('small', 'normal');
  const player = playerOn(screen, one('[data-play]', figure));
  let chosen;
  const play = async columns => {
    chosen = columns;
    const clip = await load(`${figure.dataset.clip}-${columns}`);
    if (chosen === columns) player.show(clip, {play: true});
  };
  player.watch(() => play(columns));

  const widths = one('.choices', figure);
  if (!widths) continue;
  one(`[value="${columns}"]`, widths).checked = true;
  widths.addEventListener('change', ({target}) => play(target.value));
}

// --- copying ---

const news = Object.assign(document.createElement('p'), {className: 'skip'});
news.setAttribute('role', 'status');
document.body.append(news);
for (const button of all('[data-copy]')) {
  let timer;
  button.addEventListener('click', async () => {
    const isCopied = await copy(button.previousElementSibling, {clipboard: navigator.clipboard, selection: getSelection()});
    button.lastElementChild.textContent = isCopied ? 'Copied' : 'Selected';
    button.dataset.copied = '';
    news.textContent = isCopied ? 'Copied' : 'Not copied. The text is selected.';
    clearTimeout(timer);
    timer = setTimeout(() => {
      delete button.dataset.copied;
      news.textContent = '';
    }, 1500);
  });
}

// --- what scrolls sideways can be reached with the keyboard, and what doesn't is no stop on the way ---

const markWide = () => {
  for (const box of all('.screen, pre')) {
    if (box.scrollWidth > box.clientWidth) box.tabIndex = 0;
    else box.removeAttribute('tabindex');
  }
};
markWide();
addEventListener('resize', markWide);

// --- dark and light ---

const scheme = one('.scheme');
const systemIsDark = matchMedia('(prefers-color-scheme: dark)');
const system = () => (systemIsDark.matches ? 'dark' : 'light');
const kept = {
  get: () => {
    try {
      return localStorage.getItem('scheme');
    } catch {}
  },
  set: value => {
    try {
      if (value) localStorage.setItem('scheme', value);
      else localStorage.removeItem('scheme');
    } catch {}
  },
};
const showScheme = value => {
  // Everything at once: a link that still fades would be dark on dark for a moment.
  document.documentElement.classList.add('switching');
  document.documentElement.style.colorScheme = value ?? '';
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('switching')));
  one(`[value="${value ?? system()}"]`, scheme).checked = true;
};
showScheme(kept.get());
systemIsDark.addEventListener('change', () => showScheme(kept.get()));
scheme.addEventListener('change', ({target}) => {
  // The same as the system's is no choice: then it follows that again.
  const value = target.value === system() ? undefined : target.value;
  kept.set(value);
  showScheme(value);
});

// --- finding: / goes to the field, the arrows move, Enter opens ---

for (const box of all('[data-list]')) {
  const form = one('.find', box);
  const input = one('input', form);
  const links = all('li a', box);
  const texts = new Map(links.map(link => [link, `${link.textContent} ${link.dataset.words ?? ''} ${link.closest('ul').previousElementSibling.textContent}`.toLowerCase()]));
  const shown = () => links.filter(link => !link.parentElement.hidden);
  /** What Enter opens. Beside a preview it has the pointer. */
  const next = () => shown().find(link => link.matches('[data-current]')) ?? shown()[0];
  const find = () => {
    const wanted = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    for (const link of links) link.parentElement.hidden = !wanted.every(word => texts.get(link).includes(word));
    for (const group of all('ul', box)) group.hidden = group.previousElementSibling.hidden = all('li', group).every(item => item.hidden);
    one('.none', box).hidden = shown().length > 0;
    if (wanted.length > 0 && shown().length > 0) box.dispatchEvent(new CustomEvent('found', {detail: shown()[0]}));
  };
  input.addEventListener('input', find);
  form.addEventListener('submit', event => {
    event.preventDefault();
    next()?.click();
  });
  box.addEventListener('keydown', event => {
    const places = [input, ...shown()];
    const at = places.indexOf(document.activeElement);
    const by = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (event.key === 'Escape' && input.value) {
      input.value = '';
      find();
      input.focus();
    } else if (by && at !== -1 && places[at + by]) places[at + by].focus();
    else return;
    event.preventDefault();
  });
  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || event.target.matches('input, textarea')) return;
    event.preventDefault();
    input.focus();
  });
}
// Only the list, and never the page: under the text of a narrow window it doesn't scroll by itself.
for (const here of all('.list [aria-current]')) {
  const box = here.closest('.list');
  if (here.offsetTop > box.clientHeight - 60) box.scrollTop = here.offsetTop - box.clientHeight / 2;
}

// --- the preview beside the list, like in `npx slashtui` ---

const preview = one('[data-preview]');
if (preview) {
  const box = one('#parts [data-list]');
  const screen = one('.screen', preview);
  const player = playerOn(screen, one('[data-play]', preview));
  player.watch();
  const [title, line, command] = [one('h3 a', preview), one('p', preview), one('.copy code', preview)];
  let current;
  let isAsked = false; // someone pointed at the current one, and not only the finder
  const stand = async (link, play) => {
    if (link === current && (isAsked || !play)) return;
    isAsked = play;
    current?.removeAttribute('data-current');
    current = link;
    link.dataset.current = '';
    const name = link.getAttribute('href').split('/').at(-1);
    const clip = await load(`${name}-80`);
    if (link !== current) return;
    Object.assign(title, {href: link.href, textContent: one('span', link).textContent});
    line.innerHTML = one('small', link).innerHTML;
    command.textContent = command.textContent.replace(/[a-z-]+(?=\.json$)/, name);
    screen.setAttribute('aria-label', `${title.textContent} in a terminal`);
    player.show(clip, {play});
  };
  const linkOf = ({target}) => target.closest('li a');
  box.addEventListener('focusin', event => linkOf(event) && stand(linkOf(event), true));
  box.addEventListener('found', ({detail}) => stand(detail, false));
  // A pointer on its way to somewhere else changes nothing, and neither does a list that moves under a resting one.
  let pointed;
  let timer;
  const point = link => {
    if (link === pointed) return;
    pointed = link;
    clearTimeout(timer);
    if (link) timer = setTimeout(stand, 100, link, true);
  };
  box.addEventListener('pointermove', event => event.pointerType === 'mouse' && point(linkOf(event)));
  box.addEventListener('pointerleave', () => point(null));
  // Only what plays at the top of the page starts by itself. This is the second one, and it waits.
  stand(all('li a', box)[1], false);
}

// --- one screen in every look ---

const form = one('[data-look]');
if (form) {
  const section = one('#look');
  const figure = one('.player', section);
  const columns = isSmall.matches ? 48 : 80;
  const screen = one(isSmall.matches ? '.small' : '.normal', figure);
  form.addEventListener('change', async () => {
    const look = Object.fromEntries(new FormData(form));
    const {looks} = await load(`looks-${columns}`);
    const rows = looks[`${look.theme} ${look.frame} ${look.density}`] ?? looks[`slash ${look.frame} ${look.density}`];
    figure.dataset.theme = look.theme;
    screen.innerHTML = rows.map(row => `<div>${row || ' '}</div>`).join('');
    for (const code of all('[data-says]', section)) code.hidden = code.dataset.says !== (look.theme === 'slash' ? 'slash' : 'theme');
    for (const word of all('[data-frame]', section)) word.textContent = look.frame;
    for (const word of all('[data-density]', section)) word.textContent = look.density;
  });
}
