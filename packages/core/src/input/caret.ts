import {measureElement, useCursor, type DOMElement} from 'ink';
import {useRef, type RefObject} from 'react';
import {useScreen} from '../app/screen.js';

/**
 * Puts the terminal's own cursor inside a box: give the box the ref this returns. Undefined hides the cursor.
 * Ink reads the position while it draws, after layout, so it stays right when something above the box grows.
 */
export function useCaret(at: {x: number; y: number} | undefined): RefObject<DOMElement | null> {
  const box = useRef<DOMElement>(null);
  const {setCursorPosition} = useCursor();
  const {tooNarrow} = useScreen();
  const corner = () => (box.current ? measureElement(box.current) : {x: 0, y: 0});
  if (!at || tooNarrow) {
    setCursorPosition(undefined);
    return box;
  }
  setCursorPosition({
    get x() {
      return corner().x + at.x;
    },
    get y() {
      return corner().y + at.y;
    },
  });
  return box;
}
