import type {ReactNode} from 'react';

/** One picture of a part. Tests, docs and the demo all use these. */
export interface State {
  app: ReactNode;
  /** Keys pressed before the picture. A number waits that many milliseconds. */
  press?: (string | number)[];
}
export type States = Record<string, State>;

export const noop = () => {};

export const before = `import {post} from './network';
import type {Cart} from './types';

/** Takes the money. */

// Called by the checkout page.
export async function charge(cart) {
  const res = await post('/pay', cart);
  if (!res.ok) return charge(cart);
  return res.json();
}
`;
export const after = before
  .replace('charge(cart) {', 'charge(cart, tries = 1) {')
  .replace('if (!res.ok) return charge(cart);', 'if (!res.ok && tries > 0) return charge(cart, tries - 1);');
