// The screen at the top of the first page: an old tube that takes commands. The picture is drawn as text
// on a flat canvas, and the graphics card bends it, lights it and adds the lines.

// --- what it finds, and where it stands ---

/** As many rows as a menu has on the smallest glass. */
const most = 7;

/** What a visitor may mean: commands that start like it, then parts and guides that know the word. */
export function found(asked, commands, parts) {
  const word = asked.trim().toLowerCase();
  if (word === '') return [];
  const start = word.replace(/^\//, '');
  if (start === '') return commands.slice(0, most);
  const known = parts.filter(({words}) => words.includes(start)).toSorted((a, b) => Number(b.name.startsWith(start)) - Number(a.name.startsWith(start)));
  return [...commands.filter(({name}) => name.startsWith(start)), ...known].slice(0, most);
}

/** Every measure of the picture, in pixels of the page. A row is named by its middle. */
export function layoutOf(width, height) {
  const isSmall = width < 560;
  const scale = height / 430;
  const font = isSmall ? 14 : Math.max(13, 20 * scale);
  const row = isSmall ? 28 : Math.max(19, 30 * scale);
  const pad = isSmall ? 20 : height * 0.085;
  const inset = isSmall ? 20 : width * 0.062;
  const prompt = height - pad - row / 2;
  const gap = row * (isSmall ? 1.4 : 1.75);
  const top = pad + gap;
  return {
    width, height, isSmall, font, row, inset, prompt,
    command: pad + row / 2,
    name: {top, high: height - pad - gap - top},
    columns: Math.floor((width - inset * 2) / (font * 0.6)),
    /** How far the picture moves up for a menu: the prompt goes to the first line, like a screen that got cleared. */
    scrollFor: rows => (rows === 0 ? 0 : prompt - pad - row / 2),
  };
}

/** How round the glass is. The shader and the pointer both need it. */
const round = [0.017, 0.036];
const zoom = 1.012;
/** Which row of the menu is under a point of the page, or -1. */
export function rowAt({width, height, row, prompt, scrollFor}, rows, x, y) {
  const [across, down] = [(x / width) * 2 - 1, (y / height) * 2 - 1];
  const flat = ((down * (1 + round[1] * across * across) * zoom + 1) / 2) * height;
  const at = Math.floor((flat + scrollFor(rows) - prompt - row / 2) / row);
  return at >= 0 && at < rows ? at : -1;
}

// --- the picture ---

const letters = {
  s: ['', '', '', '.######.', '##....##', '##......', '.######.', '......##', '##....##', '.######.'],
  l: Array(10).fill('##'),
  a: ['', '', '', '.######.', '......##', '.#######', '##....##', '##....##', '##....##', '.#######'],
  h: ['##', '##', '##', '#######.', ...Array(6).fill('##....##')],
  u: ['', '', '', ...Array(6).fill('##....##'), '.#######'],
  i: ['', '##', '', ...Array(7).fill('##')],
};
const wideOf = letter => Math.max(...letters[letter].map(row => row.length));
const name = [...'slashui'];
const across = name.reduce((sum, letter) => sum + wideOf(letter) + 2, -2);

// Red is ink in the colour of text, green in the accent. The shader gives them the colours of the theme.
const text = 'rgb(255 0 0)';
const dim = 'rgb(172 0 0)';
const accent = 'rgb(0 255 0)';
// Blue is no ink at all, and no glow either: words on a bright bar.
const none = 'rgb(0 0 255)';
const command = 'npx slashtui';
/** The typefaces of the page. */
const face = 'OpenMono, "Geist Mono"';

export function drawPicture(pen, at, {typed, rows, hasPrompt, value, caret, isLit, hasKeys, hint, menu, chosen}) {
  const {width, height, isSmall, font, row, inset, prompt} = at;
  const cell = font * 0.6;
  pen.fillStyle = '#000';
  pen.fillRect(0, 0, width, height);
  pen.save();
  pen.translate(0, -at.scrollFor(menu.length));
  pen.font = `500 ${font}px ${face}`;
  pen.textBaseline = 'middle';
  const write = (color, words, column, y) => {
    pen.fillStyle = color;
    pen.fillText(words, inset + column * cell, y);
  };
  const block = (column, y, isFull) => {
    const box = [inset + column * cell, y - font * 0.66, cell, font * 1.26];
    pen.fillStyle = accent;
    if (isFull) return pen.fillRect(...box);
    pen.strokeStyle = dim;
    pen.lineWidth = 1.5;
    pen.strokeRect(box[0] + 1, box[1], box[2], box[3]);
  };
  const where = isSmall ? '' : '~/your-app ';

  // A menu clears the screen: the command and the name are gone until it closes.
  if (menu.length === 0) {
    write(dim, where, 0, at.command);
    write(text, `$ ${command.slice(0, typed)}`, where.length, at.command);
    if (rows === 0 && isLit) block(where.length + 2 + typed, at.command, true);

    const w = (width - inset * 2) / across;
    const h = Math.min(at.name.high / 10, w * 1.6);
    const top = at.name.top + (at.name.high - h * 10) / 2;
    let x = inset;
    pen.fillStyle = accent;
    for (const letter of name) {
      letters[letter].slice(0, rows).forEach((line, y) => [...line].forEach((dot, i) => dot === '#' && pen.fillRect(x + i * w, top + y * h, w + 0.3, h + 0.3)));
      x += (wideOf(letter) + 2) * w;
    }
  }

  if (hasPrompt) {
    const from = where.length + 2;
    // Someone who types more than the glass is wide sees the end of it.
    const cut = Math.max(0, value.length - (at.columns - from - 1));
    write(dim, where, 0, prompt);
    write(accent, '❯', where.length, prompt);
    write(text, value.slice(cut), from, prompt);
    if (value === '') write(dim, hint, from + 2, prompt);
    if (!hasKeys || isLit) block(from + Math.max(0, caret - cut), prompt, hasKeys);
  }
  menu.forEach((one, i) => {
    const y = prompt + (i + 1) * row;
    const isOn = i === chosen;
    if (isOn) {
      pen.fillStyle = accent;
      pen.fillRect(inset - cell, y - row / 2, width - inset * 2 + cell * 2, row);
    }
    const label = one.isNothing ? one.text : `/${one.name}`;
    write(isOn ? none : one.isNothing ? dim : text, label, 0, y);
    // On a phone there is room for one of the two.
    if (!one.isNothing && !isSmall) write(isOn ? none : dim, one.text, 16, y);
  });
  pen.restore();
}

// --- the glass ---

const vertex = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const fragment = `#version 300 es
precision highp float;
out vec4 o;
uniform sampler2D picture, before; uniform vec3 text, accent, ground; uniform vec2 size, mouse, lean; uniform float edge, t, dpr, pull, hit, keys, since;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
// What the beam drew last, and what is still glowing from before it.
vec3 lit(vec2 at, float level){ return max(textureLod(picture, at, level).rgb, textureLod(before, at, level).rgb * vec3(exp(-since * 9.) * .8, exp(-since * 9.) * .8, 0.)); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, size.y * dpr - gl_FragCoord.y) / dpr;
  vec2 screen = size - 2. * edge;
  vec2 p = (px - size * .5) / screen * 2.;
  // The glass is round, so the picture is too.
  vec2 bent = p * (1. + vec2(${round}) * (p.yx * p.yx)) * ${zoom};
  float rim = box(bent * screen * .5, screen * .5, min(32., screen.y * .13));
  float inside = 1. - smoothstep(-.8, .8, rim);
  float wide = smoothstep(0., .16, t), high = smoothstep(.14, .5, t); high = .004 + .996 * high * high;

  // Around the glass: nothing but the light that falls on it, like a mirror nobody cleaned.
  vec2 back = sign(bent) * (1. - abs(1. - abs(bent)));
  vec2 around = vec2(0.);
  for (int i = 4; i < 7; i++) around += lit(back * .5 + .5, float(i)).rg * .34;
  // On a light page there is no light to fall, only a hint of shade.
  around = around * high * (text.g > ground.g ? .75 : .1) * exp(-max(rim, 0.) / (edge * .45)) * (1. - smoothstep(edge * .3, edge * .95, rim));
  around.x += .05 * exp(-max(rim - 1., 0.) / 5.) + keys * .16 * exp(-max(rim, 0.) / 3.);

  vec2 q = bent;
  // A magnet near the glass pulls the picture along.
  vec2 m = (p - mouse) * screen * .5; float far = length(m);
  q -= m / max(far, .001) * exp(-far * far / 16000.) * pull * 12. / screen * sin(far * .045 - t * 3.) * smoothstep(0., 90., far);
  // Another theme shakes it.
  float shake = exp(-hit * 3.2) * smoothstep(0., .04, hit);
  q += vec2(sin(q.y * 9. + hit * 46.) * .035, sin(q.x * 5. + hit * 38.) * .045) * shake;
  // On: a dot, a line, a picture.
  vec2 uv = q / vec2(max(wide, .002), high) * .5 + .5;
  float on = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
  float line = uv.y * screen.y / 3.;
  float jitter = (hash(vec2(floor(line), floor(t * 30.))) - .5) * .28 / screen.x;
  vec3 beam = lit(vec2(uv.x + jitter, uv.y), 0.);
  vec2 slow = lit(vec2(uv.x - 1.8 / screen.x, uv.y), 1.).rg * .22;
  vec2 ink = max(beam.rg, slow) * on;
  // How big the bright place is: a letter of the name shows its lines, a small word stays sharp.
  float big = smoothstep(.45, .95, dot(lit(uv, 4.).rg, vec2(1.)));
  float lines = .5 + .5 * cos((line - .5) * 6.2832);
  vec2 near = vec2(0.), halo = vec2(0.);
  for (int i = 2; i < 5; i++) near += lit(uv, float(i)).rg * .16;
  for (int i = 5; i < 8; i++) halo += lit(uv, float(i)).rg * .3;
  float roll = exp(-pow((fract(uv.y - t * .09) - .5) / .09, 2.));
  vec2 v = ink * mix(.62 + .38 * lines, .34 + .66 * lines, big) * (1. + .1 * roll);
  // The beam is hottest in the middle of a stroke.
  v *= .8 + .34 * lit(uv, 3.).g;
  v += (near * .34 + halo * .42) * on * (1. - .92 * beam.b);
  v = min(v, 1.) * mix(1., .74 + .26 * lines, big);
  v.x += (1. - high) * on * 1.6 + .018 + .014 * lines + .02 * roll + (hash(px + fract(t) * 91.) - .5) * .028;
  // Deep glass: darker towards the edge, darkest right before it.
  v *= 1. - .5 * smoothstep(.55, 1.42, length(p * vec2(.82, .95)));
  v *= .35 + .65 * smoothstep(0., -26., rim);
  // The window of the room in it: two slanted strips that move as you do.
  float s = p.x * screen.x / screen.y + p.y * .5 + lean.x * .1;
  float strip = smoothstep(-2.05, -1.95, s) * smoothstep(-1.35, -1.45, s) + .7 * smoothstep(-1.2, -1.12, s) * smoothstep(-.98, -1.06, s);
  v.x += strip * .045 * smoothstep(.55, -1.1, p.y + lean.y * .1) * smoothstep(-3., -22., rim);
  v.x += smoothstep(-3.4, -1.2, rim) * (.05 + .24 * smoothstep(.5, -1.2, p.y + p.x * .3) + .3 * keys);

  v = clamp(mix(around, v, inside), 0., 1.);
  float seen = max(inside, clamp(max(v.x, v.y) * 1.6, 0., 1.));
  vec3 color = clamp(ground + (text - ground) * v.x + (accent - ground) * v.y, 0., 1.);
  // Outside the glass only the light is there, and the page behind it stays as it is.
  o = vec4(color * seen, seen);
}`;

function glassOn(canvas) {
  const gl = canvas.getContext('webgl2', {antialias: false});
  if (!gl) throw new Error('No WebGL here');
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('The shader of the screen does not compile');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  // The picture that shows and the one before it, which still glows for a moment.
  let [picture, before] = [0, 1].map(() => {
    const it = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, it);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.generateMipmap(gl.TEXTURE_2D);
    return it;
  });
  const places = new Map();
  const place = one => places.get(one) ?? places.set(one, gl.getUniformLocation(program, one)).get(one);
  return {
    show(sheet) {
      [picture, before] = [before, picture];
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
    draw(values) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      for (const [one, value] of Object.entries(values)) {
        const all = [value].flat();
        gl[`uniform${all.length}f`](place(one), ...all);
      }
      for (const [unit, one, it] of [[1, 'before', before], [0, 'picture', picture]]) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, it);
        gl.uniform1i(place(one), unit);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

/** The colours of the theme that's on, whatever way they are written. */
function colorsNow() {
  const style = getComputedStyle(document.documentElement);
  const pen = Object.assign(document.createElement('canvas'), {width: 1, height: 1}).getContext('2d', {willReadFrequently: true});
  return Object.fromEntries(['ground', 'text', 'accent'].map(role => {
    pen.fillStyle = style.getPropertyValue(`--${role}`).trim();
    pen.fillRect(0, 0, 1, 1);
    return [role, [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => value / 255)];
  }));
}

// --- on the page ---

// Seconds after it's on: the command gets typed, the name printed, and then it's the visitor's turn.
const typesAt = 0.5;
const printsAt = 1.1;
const readyAt = 1.55;

export async function tubeOn(element, {commands, parts, tell, isStill, onFail}) {
  const canvas = element.querySelector('canvas');
  const input = element.querySelector('input');
  const list = element.querySelector('[role="listbox"]');
  const glass = glassOn(canvas);
  canvas.addEventListener('webglcontextlost', onFail);
  await document.fonts.load(`500 20px ${face}`);

  const sheet = document.createElement('canvas');
  const pen = sheet.getContext('2d');
  // A phone has the slash two keyboards away, so there a tap is enough.
  const isTouched = matchMedia('(pointer: coarse)');
  const usualHint = isTouched.matches ? 'tap for commands' : input.placeholder;
  let at;
  let colors = colorsNow();
  let hint = usualHint;
  let menu = [];
  let chosen = 0;
  let isInView = false;
  let frame;
  let began;
  let now = 0;
  let hitAt = -9;
  let newAt = 0;
  let pull = 0;
  let isSecond = false;
  let drawn = '';
  const mouse = {at: [9, 9], isIn: false};
  // Where the visitor is, slowly: the reflection in the glass follows.
  const lean = [0, 0];
  let edge = 0;
  const hasKeys = () => document.activeElement === input;

  const fit = () => {
    const {clientWidth: width, clientHeight: height} = element;
    if (width === 0) return;
    // Room for the light around the glass, as far as the window has it.
    edge = Math.min(width < 560 ? 22 : 44, (document.documentElement.clientWidth - width) / 2);
    at = layoutOf(width, height);
    const scale = Math.min(devicePixelRatio, 2);
    const [wide, high] = [width, height].map(value => value + edge * 2);
    Object.assign(canvas, {width: Math.round(wide * scale), height: Math.round(high * scale)});
    canvas.style = `left: ${-edge}px; top: ${-edge}px; width: ${wide}px; height: ${high}px`;
    Object.assign(sheet, {width: Math.round(at.width * scale), height: Math.round(at.height * scale)});
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    drawn = '';
  };

  /** Draws the flat picture again if anything in it is different. */
  const paint = time => {
    const state = {
      typed: Math.max(0, Math.min(command.length, Math.floor((time - typesAt) / 0.034))),
      rows: Math.max(0, Math.min(10, Math.floor((time - printsAt) / 0.038))),
      hasPrompt: time > readyAt,
      value: input.value,
      caret: input.selectionStart ?? input.value.length,
      isLit: isStill() || time % 1.06 < 0.62,
      hasKeys: hasKeys(),
      hint,
      menu,
      chosen,
    };
    const key = JSON.stringify(state);
    if (key === drawn) return false;
    drawn = key;
    newAt = isStill() ? -9 : time;
    drawPicture(pen, at, state);
    glass.show(sheet);
    return true;
  };

  const draw = time => {
    now = time;
    const isNew = paint(time);
    pull += (Number(mouse.isIn && menu.length === 0 && !isStill()) - pull) * 0.09;
    // Nothing going on: every second picture is enough.
    isSecond = !isSecond;
    if (isSecond && !isNew && !isStill() && time > readyAt && pull < 0.01 && time - hitAt > 2 && time - newAt > 0.4) return;
    if (mouse.isIn) mouse.at.forEach((value, i) => (lean[i] += (value - lean[i]) * 0.06));
    glass.draw({...colors, t: time, hit: time - hitAt, since: time - newAt, pull, lean, mouse: mouse.at, keys: Number(hasKeys()), size: [at.width + edge * 2, at.height + edge * 2], edge, dpr: canvas.width / (at.width + edge * 2)});
  };
  const step = stamp => {
    began ??= stamp;
    draw((stamp - began) / 1000);
    frame = isRunning() ? requestAnimationFrame(step) : undefined;
  };
  const isRunning = () => isInView && !document.hidden && !isStill();
  /** Goes on moving, or shows one picture to someone who wants it still. */
  const go = () => {
    if (!at) return;
    if (isStill()) draw(60);
    else if (isRunning()) frame ??= requestAnimationFrame(step);
  };

  const show = () => {
    menu = hasKeys() ? found(input.value || (isTouched.matches ? '/' : ''), commands, parts) : [];
    if (hasKeys() && menu.length === 0 && input.value.trim() !== '') menu = [{isNothing: true, text: at.isSmall ? 'nothing with that name' : 'nothing with that name. try /chart or /agent'}];
    const isEmpty = menu.length === 0 || menu[0].isNothing;
    chosen = isEmpty ? -1 : Math.max(0, Math.min(chosen, menu.length - 1));
    list.replaceChildren(...(isEmpty ? [] : menu.map(({name: label, text: words}, i) => {
      const option = Object.assign(document.createElement('li'), {id: `command-${i}`, textContent: `/${label}, ${words}`});
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', String(i === chosen));
      return option;
    })));
    input.setAttribute('aria-expanded', String(!isEmpty));
    if (isEmpty) input.removeAttribute('aria-activedescendant');
    else input.setAttribute('aria-activedescendant', `command-${chosen}`);
    go();
  };
  const run = async () => {
    const picked = menu[chosen];
    if (!picked) return;
    input.value = '';
    if (isTouched.matches) input.blur(); // and its keyboard goes away
    show();
    hint = (await picked.run()) ?? usualHint;
    go();
  };

  input.addEventListener('input', () => {
    chosen = 0;
    if (input.value !== '') hint = usualHint;
    else tell('');
    show();
    if (menu[0]?.isNothing) tell(menu[0].text);
  });
  for (const event of ['focus', 'blur']) input.addEventListener(event, show);
  input.addEventListener('keydown', event => {
    const move = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (move && chosen >= 0) {
      event.preventDefault();
      chosen = (chosen + move + menu.length) % menu.length;
      show();
    } else if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      run();
    } else if (event.key === 'Escape') {
      input.value = '';
      input.blur();
    }
  });
  const pointAt = event => {
    const {left, top} = element.getBoundingClientRect();
    const [x, y] = [event.clientX - left, event.clientY - top];
    Object.assign(mouse, {at: [(x / at.width) * 2 - 1, (y / at.height) * 2 - 1], isIn: event.pointerType !== 'touch'});
    return chosen < 0 ? -1 : rowAt(at, menu.length, x, y);
  };
  element.addEventListener('pointermove', event => {
    const row = pointAt(event);
    element.style.cursor = row < 0 ? '' : 'pointer';
    if (row < 0 || row === chosen) return;
    chosen = row;
    show();
  });
  element.addEventListener('pointerleave', () => (mouse.isIn = false));
  element.addEventListener('click', event => {
    // A screen reader clicks the option itself.
    const option = [...list.children].indexOf(event.target);
    const row = option < 0 ? pointAt(event) : option;
    if (row < 0) return input.focus({preventScroll: true});
    chosen = row;
    run();
  });

  new ResizeObserver(() => {
    fit();
    go();
  }).observe(element);
  new IntersectionObserver(entries => {
    isInView = entries.at(-1).isIntersecting;
    go();
  }).observe(element);
  document.addEventListener('visibilitychange', go);
  new MutationObserver(changes => {
    colors = colorsNow();
    if (changes.some(({attributeName}) => attributeName === 'data-theme')) hitAt = now;
    go();
  }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'style']});
  fit();

  return {
    /** Whether someone who types there sees what they type. */
    get isInView() {
      const {top, height} = element.getBoundingClientRect();
      return top > height * -0.1 && top + height < innerHeight + height * 0.1;
    },
    /** Gives it the keys, with something typed already. */
    ask(words) {
      input.focus({preventScroll: true});
      input.value = words;
      input.dispatchEvent(new Event('input'));
    },
    /** Motion was stopped, or may start again. */
    restart() {
      cancelAnimationFrame(frame);
      frame = undefined;
      go();
    },
  };
}
