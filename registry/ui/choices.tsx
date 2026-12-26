// slashui choices 0.1.0 https://slashui.dev/docs/choices
import {layoutDraft, textWidth, useCaret, useTheme, useWidth, type Decision} from '@slashtui/core';
import {Box} from './box.js';
import {Text} from './text.js';

/** Next to each other when they fit, under each other when they don't. */
export const fitsInRow = (labels: readonly string[], width: number) => rowWidth(labels) - 1 <= width;
const rowWidth = (labels: readonly string[]) => labels.reduce((sum, label) => sum + textWidth(label) + 5, -1);

export interface ChoicesProps {
  decision: Pick<Decision<string>, 'options' | 'why'>;
  stacked?: boolean;
}

/** The answers in a card, as slanted buttons, or with a pointer where nothing can be painted. After "no", a line to say what to do instead. */
export function Choices({decision: {options, why}, stacked = false}: ChoicesProps) {
  const {icons, edge, style} = useTheme();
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
    // When it's tight the slants touch.
    return (
      <Box columnGap={rowWidth(labels) <= columns ? 1 : 0} flexShrink={0}>
        {options.map(({option, focused, blocked}) => {
          // Nothing lights up while it has to wait. Grey words on the accent can't be read.
          const band = focused && !blocked ? 'accent' : 'selection';
          return (
            <Text key={option.value} wrap="truncate">
              <Text {...edge(band)}>◢</Text>
              <Text {...style(blocked ? 'muted' : 'default', band)} bold={focused}>{` ${option.label} `}</Text>
              <Text {...edge(band)}>◤</Text>
            </Text>
          );
        })}
      </Box>
    );
  }
  return (
    <Box flexDirection={stacked ? 'column' : 'row'} columnGap={3} flexShrink={0}>
      {options.map(({option, focused, blocked}) => (
        <Text key={option.value} tone={focused ? 'accent' : blocked ? 'muted' : 'default'} bold={focused} wrap="truncate">
          {focused ? `${icons.pointer} ` : '  '}
          {option.label}
        </Text>
      ))}
    </Box>
  );
}
