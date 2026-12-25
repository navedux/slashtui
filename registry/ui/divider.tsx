// slashtui divider 0.1.0 https://slashui.dev/docs/divider
import {textWidth, truncateText, useTheme, useWidth, type Tone} from '@slashtui/core';
import {Line} from './text.js';

export interface DividerProps {
  label?: string;
  tone?: Tone;
  /** What the line is made of. */
  char?: string;
}

/** A line as wide as what it stands in. `─ Today ─────────` */
export function Divider({label, tone = 'subtle', char}: DividerProps) {
  const {icons, unicode, reader} = useTheme();
  const {columns} = useWidth();
  if (reader) return label ? <Line spans={[{text: label, tone: 'muted'}]} /> : null;
  const piece = char || icons.line;
  const line = (cells: number) => piece.repeat(Math.max(0, Math.floor(cells / textWidth(piece))));
  if (!label) return <Line spans={[{text: line(columns), tone}]} />;
  const words = truncateText(label, columns - 5, {ascii: !unicode});
  return <Line spans={[{text: `${line(1)} `, tone}, {text: words, tone: 'muted'}, {text: ` ${line(columns - 3 - textWidth(words))}`, tone}]} />;
}
