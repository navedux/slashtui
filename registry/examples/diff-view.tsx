// slashtui diff-view-demo 0.1.0 https://slashui.dev/docs/diff-view
import {DiffView, type DiffViewProps} from '../ui/diff-view.js';

const before = `/** Takes the money. */
export async function charge(cart) {
  const res = await post('/pay', cart);
  if (!res.ok) return charge(cart);
  return res.json();
}
`;
const after = before.replace('charge(cart) {', 'charge(cart, tries = 1) {').replace('if (!res.ok) return charge(cart);', 'if (!res.ok && tries > 0) return charge(cart, tries - 1);');

/** With the text before and after. What `git diff` prints works too, as `patch`. */
export function DiffViewDemo({highlightWords = true}: Partial<DiffViewProps>) {
  return <DiffView filename="src/pay/charge.ts" before={before} after={after} highlightWords={highlightWords} />;
}
