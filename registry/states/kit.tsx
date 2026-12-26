import type {ReactNode} from 'react';

/** One picture of a part. Tests, docs and the demo all use these. */
export interface State {
  /** Which part it's a picture of. */
  part: string;
  app: ReactNode;
  /** Keys pressed before the picture. A number waits that many milliseconds. */
  press?: (string | number)[];
  /** Has to be there at every width. */
  keeps?: string[];
  /** The same for someone with a screen reader, when they get other words. */
  spoken?: string[];
  /** Its own text has characters that plain terminals can't show. */
  foreign?: boolean;
  /** Rows of the window in pictures, for a part that takes all of it. */
  rows?: number;
}
export type States = Record<string, State>;

export const noop = () => {};

/** Characters that terminals and careless code get wrong. */
export const hard = '日本語テスト 🚀 ⚠️ 👩‍💻 e\u0301 🇮🇳';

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
