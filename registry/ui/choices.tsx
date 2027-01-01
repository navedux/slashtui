// slashui choices 0.1.0 https://slashui.dev/docs/choices
import {layoutDraft, textWidth, useCapabilities, useCaret, useTheme, useWidth, type Decision} from '@slashtui/core';
import {Box} from './box.js';
import {Line, Text} from './text.js';

/** Next to each other when they fit, under each other when they don't. */
export const fitsInRow = (labels: readonly string[], width: number) => rowWidth(labels) - 1 <= width;
const rowWidth = (labels: readonly string[]) => labels.reduce((sum, label) => sum + textWidth(label) + 5, -1);

export interface ChoicesProps {
  decision: Pick<Decision<string>, 'options' | 'why'>;
  stacked?: boolean;
}

/** The answers in a card, as keys with a side in the shade, or with a pointer where nothing can be painted. After "no", a line to say what to do instead. */
export function Choices({decision: {options, why}, stacked = false}: ChoicesProps) {
  const {icons, edge, style, appearance} = useTheme();
  const {rows} = useCapabilities();
  const {columns} = useWidth();
  const line = why && layoutDraft(why, columns - 2);
  const box = useCaret(line && {x: 2 + line.caret.x, y: line.caret.row});
  if (line) {
    return (
      <Box flexDirection="column" flexShrink={0}>
        <Text tone="muted">What should it do instead?</Text>
        <Box ref={box}>
          <Box width={2} flexShrink={0}><Text tone="accent">{icons.pointer}</Text></Box>
          <Box flexDirection="column">
            {why.text ? line.rows.map(({text, start}) => <Text key={start} wrap="truncate">{text}</Text>) : <Text tone="muted">Leave empty to just say no</Text>}
          </Box>
        </Box>
      </Box>
    );
  }
  const labels = options.map(({option}) => option.label);
  if (!stacked && edge('accent') && edge('selection') && fitsInRow(labels, columns)) {
    const air = ' '.repeat(rowWidth(labels) <= columns ? 2 : 1);
    return (
      <Box columnGap={1} flexShrink={0}>
        {options.map(({option, focused, blocked}) => {
          // Nothing lights up while it has to wait. Grey words on the accent can't be read.
          const isLit = focused && !blocked;
          const face = air + option.label + air;
          const side = isLit ? style('accentLow') : appearance === 'light' ? style('track') : {...edge('selection'), dimColor: true};
          return (
            <Box key={option.value} flexDirection="column" flexShrink={0}>
              <Text {...style(blocked ? 'muted' : 'default', isLit ? 'accent' : 'selection')} bold={focused} wrap="truncate">{face}</Text>
              {rows >= 16 && <Text {...side}>{'▀'.repeat(textWidth(face))}</Text>}
            </Box>
          );
        })}
      </Box>
    );
  }
  return (
    <Box flexDirection={stacked ? 'column' : 'row'} columnGap={3} flexShrink={0}>
      {options.map(({option, focused, blocked}) => (
        <Line key={option.value} painted={stacked && focused && columns} spans={[{text: `${focused ? icons.pointer : ' '} ${option.label}`, tone: focused ? 'accent' : blocked ? 'muted' : 'default', bold: focused}]} />
      ))}
    </Box>
  );
}
