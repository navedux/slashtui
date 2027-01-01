// The instruments of the first page: the light, the scanner, the dial and the keyboard. Without this file every part still runs, and these stand still.
const all = (selector, inside = document) => [...inside.querySelectorAll(selector)];
const one = (selector, inside = document) => inside.querySelector(selector);
const page = document.documentElement;
const isStill = () => page.hasAttribute('data-still');
const seconds = () => performance.now() / 1000;

/** The colours of the theme that's on. */
const inks = new Map();
document.addEventListener('look', () => inks.clear());
const ink = name => {
  if (!inks.has(name)) inks.set(name, getComputedStyle(page).getPropertyValue(name).trim());
  return inks.get(name);
};

// --- light ---

/** Draws about 30 times a second while someone can see it, and only once when nothing should move. What it returns asks for a new picture. */
function drawOn(canvas, draw) {
  const context = canvas.getContext('2d');
  const box = {wide: 0, high: 0};
  let isSeen = false;
  let frame;
  let last = 0;
  const loop = now => {
    frame = undefined;
    if (!isSeen || box.wide === 0) return;
    if (now - last > 30) {
      last = now;
      context.clearRect(0, 0, box.wide, box.high);
      draw(context, box, isStill() ? 0 : now / 1000);
    }
    if (!isStill()) frame = requestAnimationFrame(loop);
  };
  const again = () => {
    last = 0;
    frame ??= requestAnimationFrame(loop);
  };
  new ResizeObserver(() => {
    const scale = Math.min(2, devicePixelRatio);
    Object.assign(box, {wide: canvas.clientWidth, high: canvas.clientHeight});
    Object.assign(canvas, {width: box.wide * scale, height: box.high * scale});
    context.setTransform(scale, 0, 0, scale, 0, 0);
    again();
  }).observe(canvas);
  new IntersectionObserver(entries => {
    isSeen = entries.at(-1).isIntersecting;
    if (isSeen) again();
  }).observe(canvas);
  for (const name of ['look', 'still']) document.addEventListener(name, again);
  return again;
}

/** The same number for the same place every time, from 0 to 1. */
const chance = (x, y = 0) => {
  const number = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return number - Math.floor(number);
};

const steps = 9;
/** Light, made of slashes. `at` says how bright a place is, from 0 to 1. A few steps are enough, and each step is one stroke of the pen. */
function slashes(context, {wide, high}, now, at) {
  const pens = Array.from({length: steps}, () => new Path2D());
  for (let row = 0; row * 15 < high; row++) {
    for (let column = 0; column * 11 < wide; column++) {
      const [x, y, seed] = [column * 11 + 5.5, row * 15 + 7.5, chance(column, row)];
      // Each one flickers on its own, or it looks like a smooth light with a pattern on it.
      const light = at(x, y, seed) * (0.62 + 0.38 * Math.sin(now * (0.8 + seed * 2.4) + seed * 40));
      if (light < 0.03) continue;
      const pen = pens[Math.min(steps - 1, Math.floor(light * steps))];
      pen.moveTo(x - 2.5, y + 4.5);
      pen.lineTo(x + 2.5, y - 4.5);
    }
  }
  context.strokeStyle = ink('--accent');
  context.lineWidth = 1.5;
  for (const [i, pen] of pens.entries()) {
    context.globalAlpha = (i + 0.7) / steps;
    context.stroke(pen);
  }
  context.globalAlpha = 1;
}

/** Where something is on a canvas. */
function placeOf(element, canvas) {
  const [a, b] = [element, canvas].map(one => one.getBoundingClientRect());
  return {left: a.left - b.left, top: a.top - b.top, right: a.right - b.left, bottom: a.bottom - b.top, x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2, wide: a.width};
}
/** How far outside of something a point is. */
const outside = ({left, top, right, bottom}, x, y) => Math.hypot(Math.max(left - x, 0, x - right), Math.max(top - y, 0, y - bottom));
/** Nobody can read words with light behind them. */
const isBehind = (places, x, y) => places.some(place => outside(place, x, y) < 12);
/** A hill: 1 in its middle, and nothing a little away from it. */
const hill = (distance, wide) => Math.exp(-((distance / wide) ** 2));

/** Rings of light that run away from where something happened. */
function ripples(speed, wide, fade) {
  let list = [];
  return {
    add: (x = 0, y = 0) => !isStill() && list.push({x, y, from: seconds()}),
    now(now) {
      list = list.filter(({from}) => (now - from) * fade < 4);
      return list.map(({x, y, from}) => ({x, y, far: (now - from) * speed, left: Math.exp(-(now - from) * fade)}));
    },
    light: (rings, distanceTo) => rings.reduce((sum, ring) => sum + ring.left * hill(distanceTo(ring) - ring.far, wide), 0),
  };
}

// --- same edit: the scanner ---

const scan = one('.scan');
if (scan) {
  const [canvas, slide, pre, beam] = ['.light', 'input', 'pre', '.beam'].map(selector => one(selector, scan));
  const rest = Number(slide.value);
  const isWide = () => getComputedStyle(beam).position === 'absolute';
  const words = one('.out .tag', scan);
  /** Every letter of what git prints, with its place and its colour. */
  const letters = [];
  let [column, row] = [0, 0];
  for (const node of pre.childNodes) {
    const role = node.className?.match(/c-(\w+)/)?.[1] ?? (node.className === 'cursor' ? 'text' : 'muted');
    for (const letter of node.textContent) {
      if (letter === '\n') [column, row] = [0, row + 1];
      else letters.push({letter: node.className === 'cursor' ? '█' : letter, column: column++, row, role: `--${role}`});
    }
  }
  const wide = Array.from({length: row + 1}, (_, i) => letters.filter(({row}) => row === i).length);
  const noise = [...'/\\|<>=+-*#%&$01{}[]?!'];

  const again = drawOn(canvas, (context, box, now) => {
    if (!isWide()) {
      const {y} = placeOf(beam, canvas);
      return slashes(context, box, now, (x, at) => 0.9 * hill(at - y, 30) * (1 - Math.abs(x / box.wide - 0.5)));
    }
    const {x: light} = placeOf(beam, canvas);
    const {left, top} = placeOf(pre, canvas);
    const size = Number.parseFloat(getComputedStyle(pre).fontSize);
    const [letterWide, rowHigh] = [size * 0.6, size * 1.34];
    // At rest it leaves every letter alone, so both can be read. Away from there it pulls them in from far.
    const reach = Math.min(150, 24 + Math.abs(slide.value - rest) * 0.6);
    const places = [placeOf(words, canvas)];
    slashes(context, box, now, (x, y, seed) => {
      const away = x - light;
      if (isBehind(places, x, y)) return 0;
      return away < 0 ? 0.5 * Math.exp(away / 26) : Math.exp(-away / (12 + seed * 26)) * (0.5 + 0.5 * hill(y - box.high / 2, box.high / 2.4));
    });
    // What comes out of it: a ray for each row, as long as the row.
    for (const [i, count] of wide.entries()) {
      const y = top + (i + 0.5) * rowHigh;
      const long = (22 + count * 1.1) * (0.75 + 0.25 * Math.sin(now * (3 + chance(i) * 4) + i));
      const ray = context.createLinearGradient(light, 0, light + long, 0);
      ray.addColorStop(0, ink('--accent'));
      ray.addColorStop(1, 'transparent');
      context.globalAlpha = 0.6;
      context.fillStyle = ray;
      context.fillRect(light, y - 0.5, long, 1);
    }
    // What goes into it: the letters get brighter, lose their shape and are pulled in.
    context.font = `${size}px ${getComputedStyle(pre).fontFamily}`;
    context.textBaseline = 'middle';
    for (const {letter, column, row, role} of letters) {
      const x = left + column * letterWide;
      const away = light - x;
      if (away < letterWide) continue;
      const pull = Math.max(0, 1 - away / reach) ** 2;
      const seed = chance(column, row);
      const isLost = letter !== ' ' && pull > 0.12 + seed * 0.8;
      const shown = isLost ? noise[Math.floor(chance(column + Math.floor(now * 12 + seed * 9), row) * noise.length)] : letter;
      const at = Math.min(light - letterWide - 1, x + pull * 22);
      const y = top + (row + 0.5) * rowHigh + 0.5;
      context.globalAlpha = 1 - pull * 0.9;
      context.fillStyle = ink(role);
      context.fillText(shown, at, y);
      if (pull < 0.02) continue;
      context.globalAlpha = pull;
      context.fillStyle = ink('--accent');
      context.fillText(shown, at, y);
    }
    context.globalAlpha = 1;
    one('.raw', scan).dataset.drawn = '';
  });

  const put = value => {
    slide.value = value;
    slide.setAttribute('aria-valuetext', `${Math.round(slide.value / 10)} percent`);
    scan.style.setProperty('--at', slide.value / 1000);
    again();
  };
  let trip = 0;
  /** Slowly in, slowly out. Whoever takes the light in the meantime has it. */
  function glide(to, time) {
    const [from, start, mine] = [Number(slide.value), performance.now(), ++trip];
    const move = now => {
      if (mine !== trip) return;
      const part = Math.min(1, Math.max(0, (now - start) / time));
      put(from + (to - from) * (part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2));
      if (part < 1) requestAnimationFrame(move);
    };
    requestAnimationFrame(move);
  }
  slide.addEventListener('input', () => {
    trip++;
    put(slide.value);
  });
  // One press of an arrow is a step that can be seen.
  slide.addEventListener('keydown', event => {
    const by = {ArrowLeft: -25, ArrowDown: -25, ArrowRight: 25, ArrowUp: 25}[event.key];
    if (!by) return;
    event.preventDefault();
    trip++;
    put(Number(slide.value) + by);
  });
  // Someone who takes the keys of the part sees all of it.
  one('.out .demo', scan).addEventListener('focus', () => slide.value > rest && (isStill() ? put(rest) : glide(rest, 300)));
  // The first time, the light goes over it once: what git prints is whole, and turns into the other one.
  if (!isStill() && isWide() && scan.getBoundingClientRect().top > innerHeight * 0.6) {
    put(955);
    const waits = new IntersectionObserver(
      ([{isIntersecting}]) => {
        if (!isIntersecting) return;
        waits.disconnect();
        setTimeout(() => trip === 0 && glide(rest, 1500), 500);
      },
      {threshold: 0.6},
    );
    waits.observe(scan);
  }
}

// --- made for agents: the desk ---

const desk = one('.desk');
if (desk) {
  const [canvas, stand] = ['.light', '.bay'].map(selector => one(selector, desk));
  const words = one('.head p', desk.parentElement);
  const rings = ripples(420, 30, 2.6);
  let warmth = 0;
  drawOn(canvas, (context, box, now) => {
    const [place, above] = [stand, words].map(element => placeOf(element, canvas));
    const running = rings.now(now);
    warmth *= 0.93;
    slashes(context, box, now, (x, y) => {
      const away = outside(place, x, y);
      return away === 0 || isBehind([above], x, y) ? 0 : Math.exp(-away / (46 + warmth * 40)) * (0.5 + warmth * 0.5) + 0.9 * rings.light(running, () => away);
    });
  });
  // The pulse is at the part when its line is through.
  desk.addEventListener('input', () => setTimeout(() => rings.add(), 330));
  desk.addEventListener('hit', () => (warmth = Math.min(1, warmth + 0.35)));
}

// --- change everything: the dial ---

const ring = one('.ring');
if (ring) {
  const [canvas, needle] = ['.light', '.needle'].map(selector => one(selector, ring.parentElement));
  const words = all('h2, .head p, .links, .theme b, .readout dl', ring.parentElement);
  const plates = all('label', ring).map(label => ({input: one('input', label), turned: Number(label.dataset.turned)}));
  const waves = ripples(330, 26, 2);
  let turn = plates[0].turned;
  let shown = turn;
  const again = drawOn(canvas, (context, box, now) => {
    const {x: middle, y: center, wide} = placeOf(ring, canvas);
    const unit = wide / 640;
    const running = waves.now(now);
    const places = words.map(word => placeOf(word, canvas));
    shown = isStill() ? turn : shown + (turn - shown) * 0.22;
    const ahead = ((shown - 90) * Math.PI) / 180;
    slashes(context, box, now, (x, y) => {
      const far = Math.hypot(x - middle, y - center) / unit;
      if (far < 118 || (far > 205 && (far < 316 || isBehind(places, x, y)))) return 0;
      const facing = Math.max(0, Math.cos(Math.atan2(y - center, x - middle) - ahead));
      const wave = waves.light(running, () => far - 300);
      return far < 300 ? 0.16 + 0.8 * facing ** 26 : Math.exp(-(far - 316) / 58) * (0.14 + 0.9 * facing ** 8) + wave;
    });
  });
  const setTurn = next => {
    turn = next;
    needle.style.transform = `rotate(${turn}deg)`;
    again();
  };
  /** From here to there, the short way round. */
  const between = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;
  const isHeld = () => 'held' in needle.dataset;
  const chosen = () => plates.findIndex(({input}) => input.checked);
  const settle = () => setTurn(turn + between(turn, plates[chosen()].turned));
  const choose = ({input}) => {
    if (input.checked) return;
    input.checked = true;
    input.dispatchEvent(new Event('input', {bubbles: true}));
  };
  document.addEventListener('look', () => {
    waves.add();
    if (!isHeld()) settle();
  });

  const angleOf = ({clientX, clientY}) => {
    const {left, top, width} = ring.getBoundingClientRect();
    return (Math.atan2(clientX - left - width / 2, top + width / 2 - clientY) * 180) / Math.PI;
  };
  let before = 0;
  let moved = 0;
  needle.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    needle.setPointerCapture(event.pointerId);
    needle.dataset.held = '';
    [before, moved] = [angleOf(event), 0];
  });
  needle.addEventListener('pointermove', event => {
    if (!isHeld()) return;
    const now = angleOf(event);
    const by = between(before, now);
    before = now;
    moved += Math.abs(by);
    setTurn(turn + by);
    choose(plates.toSorted((a, b) => Math.abs(between(turn, a.turned)) - Math.abs(between(turn, b.turned)))[0]);
  });
  needle.addEventListener('pointerup', () => {
    // A press without a turn is one step further.
    if (isHeld() && moved < 2) choose(plates[(chosen() + 1) % plates.length]);
  });
  needle.addEventListener('lostpointercapture', () => {
    delete needle.dataset.held;
    settle();
  });
  settle();
}

// --- charts: a chart of light over its title ---

const wall = one('.wall .light');
if (wall) {
  const title = one('.wall h2');
  drawOn(wall, (context, box, now) => {
    const low = placeOf(title, wall).top - 14;
    slashes(context, box, now, (x, y) => {
      const at = x / 74 + now * 0.35;
      const line = low * (0.66 - 0.2 * Math.sin(at) - 0.13 * Math.sin(at * 2.3 + 1) - 0.08 * Math.sin(at * 5.1));
      const under = y - line;
      if (under < -9 || y > low) return 0;
      return under < 7 ? 1 : 0.5 * Math.exp(-under / 60) * (1 - y / low) + 0.05;
    });
  });
}

// --- keys first: the keyboard ---

const hands = one('.hands');
if (hands) {
  const canvas = one('.light', hands);
  const caps = new Map(all('.cap', hands).map(cap => [cap.dataset.cap, cap]));
  const waves = ripples(360, 20, 3.4);
  drawOn(canvas, (context, box, now) => {
    const board = placeOf(one('.board', hands), canvas);
    const running = waves.now(now);
    slashes(context, box, now, (x, y) => {
      const far = Math.hypot((x - board.x) / board.wide, (y - board.y) / (board.bottom - board.top)) * 2;
      return 0.42 * hill(far, 0.95) + waves.light(running, ring => Math.hypot(x - ring.x, (y - ring.y) * 1.7));
    });
  });
  const alias = {backspace: 'delete'};
  const timers = new Map();
  hands.addEventListener('hit', ({detail}) => {
    const isCapital = detail.length === 1 && detail !== detail.toLowerCase();
    const names = isCapital ? ['shift', detail.toLowerCase()] : detail.length > 1 ? detail.split('+') : [detail];
    for (const name of names) {
      const cap = caps.get(alias[name] ?? name);
      if (!cap) continue;
      cap.dataset.hit = '';
      clearTimeout(timers.get(cap));
      timers.set(cap, setTimeout(() => delete cap.dataset.hit, 120));
      const {x, y} = placeOf(cap, canvas);
      waves.add(x, y);
    }
  });
}

// --- any window: what the window gave up is hatched, like on a drawing ---

const plan = one('.plan');
if (plan) {
  const [canvas, stand, rule] = ['.light', '.edge', '.rule'].map(selector => one(selector, plan));
  const again = drawOn(canvas, (context, box, now) => {
    const place = placeOf(stand, canvas);
    const end = place.left + Number.parseFloat(getComputedStyle(stand, '::after').width);
    const last = placeOf(rule, canvas).right + 7;
    slashes(context, box, now, (x, y) => (x < end + 4 || x > last || y < place.top + 55 || y > place.bottom - 55 ? 0 : 0.2 + 0.7 * Math.exp(-(x - end) / 60)));
  });
  new MutationObserver(again).observe(stand, {attributeFilter: ['style']});
}

// --- slashui Pro: not lit yet ---

const app = one('.app');
if (app) {
  const canvas = one('.light', app);
  drawOn(canvas, (context, box, now) => {
    const {x: middle, bottom, wide} = placeOf(one('.apart', app), canvas);
    slashes(context, box, now, (x, y) => 0.5 * hill(x - middle, wide / 3) * hill(y - bottom + 130, 110));
  });
}
