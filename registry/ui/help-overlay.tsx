// slashtui help-overlay 0.1.0 https://slashui.dev/docs/help-overlay
import {textWidth, truncateText, useCapabilities, useHelp, useTheme, useWidth, type Hint, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {keyName, KeyHints} from './key-hints.js';
import {Line, Text} from './text.js';

/** Every key that works right now. Opens with `?`, closes with Esc. Put it just below the prompt. */
export function HelpOverlay() {
  const {unicode} = useTheme();
  const {rows: windowRows} = useCapabilities();
  const {columns, name} = useWidth();
  const across = name === 'compact' ? 1 : 2;
  // Around it: the prompt, "3 more", an empty row, the status row, and one row the terminal needs.
  const {open, keys, rows, above, below, hints} = useHelp({across, height: Math.max(2, windowRows - 8)});
  if (!open) return null;

  const column = Math.floor((columns - 4) / across);
  const longest = Math.max(...keys.map(hint => textWidth(keyName(hint.keys, unicode))));
  const cell = (hint: Hint): Span[] => {
    const label = truncateText(hint.label, column - longest - 5, {ascii: !unicode});
    return [{text: keyName(hint.keys, unicode).padEnd(longest + 3)}, {text: label.padEnd(column - longest - 3), tone: 'muted'}];
  };
  return (
    <Box flexDirection="column" flexShrink={0}>
      {rows.map((row, i) => <Line key={i} spans={[{text: '  '}, ...row.flatMap(cell)]} />)}
      {above + below > 0 && <Text tone="muted">{below > 0 ? `  ${below} more` : ' '}</Text>}
      <Box height={1} />
      {hints.length > 0 && <KeyHints hints={hints} />}
    </Box>
  );
}
