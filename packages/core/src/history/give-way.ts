import type {DOMElement} from 'ink';

/**
 * When the window is full, only unfinished history gives way. The prompt or a card never loses a row, whatever boxes stand around them.
 * Left alone, the layout takes a little from every box. So before each layout, everything next to the history is told to keep its height.
 */
export function giveWay(live: DOMElement | null): void {
  let root = live;
  while (root?.parentNode) root = root.parentNode;
  const layout = root?.yogaNode;
  if (!live || !layout) return;
  const calculate = layout.calculateLayout;
  layout.calculateLayout = (...size) => {
    for (let node = live; node.parentNode; node = node.parentNode) {
      const {style, childNodes} = node.parentNode;
      if (!style.flexDirection?.startsWith('column')) continue; // next to each other they share the width
      for (const other of childNodes) other.yogaNode?.setFlexShrink(other === node ? 1 : 0);
    }
    calculate.apply(layout, size);
  };
}
