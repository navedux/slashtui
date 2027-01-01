type Point = readonly [x: number, y: number];
type Stroke = readonly Point[];

const line = (...points: Point[]): Stroke => points;
const dot = (x: number, y: number): Stroke => [[x, y], [x, y]];
/** A piece of a ring. 0 is on the right, 90 at the bottom. */
const ring = (x: number, y: number, width: number, height: number, from = 0, to = 360): Stroke =>
  Array.from({length: 25}, (_, i) => {
    const at = ((from + ((to - from) * i) / 24) * Math.PI) / 180;
    return [x + width * Math.cos(at), y + height * Math.sin(at)];
  });

const bowl = ring(2.25, 5.5, 2.25, 2.5);
const arch = ring(2.25, 5.25, 2.25, 2.25, 180, 360);

/** Letters as strokes of a pen. Tall ones start at 0, small ones at 3, all of them stand on 8, and tails end at 10.5. */
const letters: Record<string, readonly Stroke[]> = {
  a: [bowl, line([4.5, 3], [4.5, 8])],
  b: [line([0, 0], [0, 8]), bowl],
  c: [ring(2.25, 5.5, 2.25, 2.5, 50, 310)],
  d: [bowl, line([4.5, 0], [4.5, 8])],
  e: [ring(2.25, 5.5, 2.25, 2.5, 45, 360), line([0, 5.5], [4.5, 5.5])],
  f: [line([1.2, 1.5], [1.2, 8]), ring(2.7, 1.5, 1.5, 1.5, 180, 270), line([0, 3.2], [2.7, 3.2])],
  g: [bowl, line([4.5, 3], [4.5, 8.5]), ring(2.25, 8.5, 2.25, 2, 0, 140)],
  h: [line([0, 0], [0, 8]), arch, line([4.5, 5.25], [4.5, 8])],
  i: [line([0, 3], [0, 8]), dot(0, 0.4)],
  j: [line([1.5, 3], [1.5, 9]), ring(0, 9, 1.5, 1.5, 0, 90), dot(1.5, 0.4)],
  k: [line([0, 0], [0, 8]), line([4, 3], [0, 6]), line([1.4, 5], [4.2, 8])],
  l: [line([0, 0], [0, 8])],
  m: [line([0, 3], [0, 8]), ring(1.9, 4.9, 1.9, 1.9, 180, 360), line([3.8, 4.9], [3.8, 8]), ring(5.7, 4.9, 1.9, 1.9, 180, 360), line([7.6, 4.9], [7.6, 8])],
  n: [line([0, 3], [0, 8]), arch, line([4.5, 5.25], [4.5, 8])],
  o: [bowl],
  p: [line([0, 3], [0, 10.5]), bowl],
  q: [bowl, line([4.5, 3], [4.5, 10.5])],
  r: [line([0, 3], [0, 8]), ring(2.25, 5.25, 2.25, 2.25, 180, 290)],
  s: [ring(2, 4.25, 2, 1.25, -25, -270), ring(2, 6.75, 2, 1.25, -90, 155)],
  t: [line([1.2, 1], [1.2, 6.5]), ring(2.7, 6.5, 1.5, 1.5, 180, 90), line([0, 3], [2.9, 3])],
  u: [line([0, 3], [0, 5.75]), ring(2.25, 5.75, 2.25, 2.25, 0, 180), line([4.5, 3], [4.5, 8])],
  v: [line([0, 3], [2.2, 8], [4.4, 3])],
  w: [line([0, 3], [1.8, 8], [3.6, 3.4], [5.4, 8], [7.2, 3])],
  x: [line([0, 3], [4.2, 8]), line([4.2, 3], [0, 8])],
  y: [line([0, 3], [2.2, 8]), line([4.4, 3], [1.2, 10.5])],
  z: [line([0, 3], [4, 3], [0, 8], [4, 8])],
  0: [ring(2.25, 4, 2.25, 4)],
  1: [line([0, 1.8], [2, 0], [2, 8])],
  2: [ring(2.2, 2.3, 2.2, 2.3, 180, 380), line([4.27, 3.09], [0, 8], [4.4, 8])],
  3: [ring(2, 2.1, 2.1, 2.1, -160, 90), ring(2, 6.05, 2.3, 1.95, -90, 160)],
  4: [line([3.4, 8], [3.4, 0], [0, 5.6], [4.6, 5.6])],
  5: [line([4, 0], [0.6, 0], [0.3, 3.6]), ring(2, 5.4, 2.4, 2.6, -135, 150)],
  6: [ring(2.25, 5.6, 2.25, 2.4), line([0.1, 5], [3.2, 0])],
  7: [line([0, 0], [4.4, 0], [1.4, 8])],
  8: [ring(2.25, 2, 1.9, 2), ring(2.25, 6, 2.25, 2)],
  9: [ring(2.25, 2.4, 2.25, 2.4), line([4.4, 3], [1.3, 8])],
  '.': [dot(0, 8)],
  '-': [line([0, 5.5], [2.4, 5.5])],
  '/': [line([0, 8], [3.2, 0])],
  '!': [line([0, 0], [0, 5.2]), dot(0, 8)],
  '?': [ring(2.1, 2.1, 2.1, 2.1, 180, 400), line([3.7, 3.45], [2.1, 4.7], [2.1, 5.3]), dot(2.1, 8)],
  _: [line([0, 10], [4.4, 10])],
  '@': [ring(4.8, 5.4, 4.8, 5.1, 50, 360), ring(4.8, 5.4, 1.6, 1.8), line([6.4, 3.6], [6.4, 6]), ring(8, 6, 1.6, 1.6, 0, 180)],
  '+': [line([2.1, 3.4], [2.1, 7.6]), line([0, 5.5], [4.2, 5.5])],
  ':': [dot(0, 3.7), dot(0, 8)],
  '#': [line([1.6, 0], [0.8, 8]), line([4.6, 0], [3.8, 8]), line([0.2, 2.5], [5.4, 2.5]), line([0, 5.5], [5.2, 5.5])],
  '&': [line([5.4, 8], [0.9, 2.5]), ring(2.3, 1.7, 1.5, 1.7, 150, 390), line([3.6, 2.5], [1, 4.6]), ring(2.3, 6, 2.3, 2, 220, 10), line([4.5, 6.3], [5.2, 4.7])],
  "'": [line([0, 0], [0, 1.6])],
};

const thick = 1.7;
const apart = 1.2;
const space = 2.5;

function farFrom([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): number {
  const [dx, dy] = [bx - ax, by - ay];
  const long = dx * dx + dy * dy;
  const at = long === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long));
  return Math.hypot(x - ax - at * dx, y - ay - at * dy);
}

const nothing = {width: 0, height: 0, isOn: () => false};

/** Big lettering for `drawDots`, as large as fits: a to z, 0 to 9 and `. - / ! ? _ @ + : # & '`. With any other sign in it there is no drawing: half a word says something else. */
export function letterDots(text: string, width: number, height: number): {width: number; height: number; isOn(x: number, y: number): boolean} {
  const strokes: Stroke[] = [];
  let x = 0;
  for (const letter of text.toLowerCase().normalize('NFD').replaceAll(/\p{M}/gu, '')) {
    const shape = letters[letter];
    if (!shape && letter.trim()) return nothing;
    if (shape) strokes.push(...shape.map(stroke => stroke.map(([px, py]): Point => [px + x, py])));
    x += (shape ? Math.max(...shape.flat().map(([px]) => px)) + thick : space) + apart;
  }
  const all = strokes.flat();
  if (all.length === 0) return nothing;

  const [left, right] = [Math.min(...all.map(point => point[0])), Math.max(...all.map(point => point[0]))];
  const [top, bottom] = [Math.min(...all.map(point => point[1])), Math.max(...all.map(point => point[1]))];
  const scale = Math.min(width / (right - left + thick), height / Math.max(bottom - top + thick, 5));
  const columns = Math.min(width, Math.ceil((right - left + thick) * scale));
  const rows = Math.min(height, Math.ceil((bottom - top + thick) * scale));
  const reach = Math.max(thick / 2, 0.6 / scale); // a very small pen still leaves a line
  const on = new Set<number>();
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const point: Point = [(column + 0.5) / scale + left - thick / 2, (row + 0.5) / scale + top - thick / 2];
      if (strokes.some(stroke => stroke.some((to, i) => i > 0 && farFrom(point, stroke[i - 1]!, to) <= reach))) on.add(row * columns + column);
    }
  }
  return {width: columns, height: rows, isOn: (column, row) => column >= 0 && row >= 0 && column < columns && row < rows && on.has(row * columns + column)};
}
