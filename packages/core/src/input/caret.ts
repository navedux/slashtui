import {measureElement, useCursor, type DOMElement} from 'ink';
import {useState, type RefCallback} from 'react';
import {useScreen} from '../app/screen.js';

/**
 * Puts the terminal's own cursor inside a box: give the box the ref this returns. Undefined hides the cursor.
 * Ink reads the position while it draws, after layout, so it stays right when something above the box grows.
 */
export function useCaret(at: {x: number; y: number} | undefined): RefCallback<DOMElement> {
  // State and not a ref: Ink draws a new box before anyone can know where it is, so it has to draw once more.
  const [box, setBox] = useState<DOMElement | null>(null);
  const {setCursorPosition} = useCursor();
  const {tooNarrow} = useScreen();
  if (!at || !box || tooNarrow) {
    setCursorPosition(undefined);
    return setBox;
  }
  setCursorPosition({
    get x() {
      return measureElement(box).x + at.x;
    },
    get y() {
      return measureElement(box).y + at.y;
    },
  });
  return setBox;
}
