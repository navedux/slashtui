/** The same number between 0 and 1 for the same three, and another one for its neighbours. */
function scatter(x: number, y: number, z: number): number {
  let n = Math.imul(x + 7, 374761393) ^ Math.imul(y + 3, 668265263) ^ Math.imul(z + 5, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const between = (a: number, b: number, share: number) => a + (b - a) * share * share * (3 - 2 * share);

/** Clouds: a number from 0 to 1 that changes slowly in every direction. With time as the third one, they move. */
export function noise(x: number, y = 0, z = 0): number {
  const [a, b, c] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const layer = (at: number) => between(between(scatter(a, b, at), scatter(a + 1, b, at), x - a), between(scatter(a, b + 1, at), scatter(a + 1, b + 1, at), x - a), y - b);
  return between(layer(c), layer(c + 1), z - c);
}
