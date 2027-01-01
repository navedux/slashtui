// slashui text 0.1.0 https://slashui.dev/docs/text
import {oneLine, spansWidth, truncateText, useTheme, useWidth, type Span, type Tone} from '@slashtui/core';
import {Text as InkText, type TextProps as InkTextProps} from 'ink';

export interface TextProps extends InkTextProps {
  /** What it means. The theme decides what that looks like. */
  tone?: Tone;
  /** Stay on one row, and cut here when there's no room. */
  truncate?: 'end' | 'middle';
  /** Cells it may use. Without it, everything there is. */
  maxWidth?: number;
}

/** Ink's Text, with a meaning instead of a colour. */
export function Text({tone = 'default', truncate, maxWidth, children, ...props}: TextProps) {
  const {style, unicode} = useTheme();
  const {full} = useWidth();
  const cut = (text: string) => truncateText(oneLine(text), maxWidth ?? full, {position: truncate, ascii: !unicode});
  return (
    <InkText {...style(tone)} {...(truncate && {wrap: 'truncate'})} {...props}>
      {truncate && typeof children === 'string' ? cut(children) : children}
    </InkText>
  );
}

export interface LineProps {
  spans: readonly Span[];
  /** Paints a band behind it, this many cells wide. It says where someone is, or what they wrote. */
  painted?: number | false;
}

/** One row of coloured pieces, the way core hands them out. */
export function Line({spans, painted = false}: LineProps) {
  const {style, edge} = useTheme();
  const width = edge('selection') ? painted : false; // a band only where one can be painted
  const pieces = width === false ? spans : [...spans, {text: ' '.repeat(Math.max(0, width - spansWidth(spans)))}];
  return (
    <InkText wrap="truncate">
      {pieces.length === 0 && ' '}
      {pieces.map(({text, tone = 'default', band, bold, italic, underline, strike}: Span, i) => {
        const look = style(tone, band ?? (width === false ? undefined : 'selection'));
        return (
          <InkText
            key={i}
            {...look}
            bold={bold || look.bold}
            italic={italic}
            underline={underline || look.underline}
            strikethrough={strike}
          >
            {text}
          </InkText>
        );
      })}
    </InkText>
  );
}
