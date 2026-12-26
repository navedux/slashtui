import {useBoxMetrics, type DOMElement} from 'ink';
import {useRef, type RefObject} from 'react';

/** How many rows a box got, for what has to fill it, like a log. It's 0 until the box has been drawn once. */
export function useBoxRows(): {box: RefObject<DOMElement | null>; rows: number} {
  const box = useRef<DOMElement>(null);
  const {clientHeight} = useBoxMetrics(box);
  return {box, rows: clientHeight};
}
