import type {DOMElement} from 'ink';

/** The histories of each app. */
const histories = new WeakMap<DOMElement, Set<DOMElement>>();

/**
 * When the window is full, only the history gives way. The prompt or a card never loses a row, whatever boxes stand around them.
 * Left alone, the layout takes a little from every box. So before each layout, everything next to the history is told to keep its height.
 */
export function giveWay(live: DOMElement | null): (() => void) | undefined {
  let root = live;
  while (root?.parentNode) root = root.parentNode;
  const layout = root?.yogaNode;
  if (!live || !root || !layout) return;
  const all = histories.get(root) ?? new Set();
  if (!histories.has(root)) {
    histories.set(root, all);
    const calculate = layout.calculateLayout;
    layout.calculateLayout = (...size) => {
      for (const one of all) makeRoom(one);
      calculate.apply(layout, size);
    };
  }
  all.add(live);
  return () => {
    all.delete(live);
  };
}

function makeRoom(live: DOMElement): void {
  for (let node = live; node.parentNode; node = node.parentNode) {
    const {style, childNodes} = node.parentNode;
    if (!style.flexDirection?.startsWith('column')) continue; // next to each other they share the width
    for (const other of childNodes) other.yogaNode?.setFlexShrink(other === node ? 1 : 0);
  }
}
