// slashtui text 0.1.0 https://slashui.dev/docs/text
import {oneLine, truncateText, useTheme, useWidth, type Span, type Tone} from '@slashtui/core';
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
}

/** One row of coloured pieces, the way core hands them out. */
export function Line({spans}: LineProps) {
  const {style} = useTheme();
  return (
    <InkText wrap="truncate">
      {spans.length === 0 && ' '}
      {spans.map(({text, tone = 'default', band, bold, italic, underline, strike}, i) => {
        const look = style(tone, band);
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
