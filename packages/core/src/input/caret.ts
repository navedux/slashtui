import {measureElement, useCursor, type DOMElement} from 'ink';
import type {RefObject} from 'react';
import {minimumColumns, useScreen} from '../app/screen.js';

/**
 * Puts the terminal's own cursor inside a box. Undefined hides it.
 * Ink reads the position while it draws, after layout, so it stays right when something above the box grows.
 */
export function useCaret(box: RefObject<DOMElement | null>, at: {x: number; y: number} | undefined): void {
  const {setCursorPosition} = useCursor();
  const {columns} = useScreen();
  const corner = () => (box.current ? measureElement(box.current) : {x: 0, y: 0});
  if (!at || columns < minimumColumns) {
    setCursorPosition(undefined);
    return;
  }
  setCursorPosition({
    get x() {
      return corner().x + at.x;
    },
    get y() {
      return corner().y + at.y;
    },
  });
}
