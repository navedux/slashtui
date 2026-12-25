// slashtui key-value-list 0.1.0 https://slashui.dev/docs/key-value-list
import {safeText, textWidth, useLog, useWidth, wrapText, type Tone} from '@slashtui/core';
import {Box} from './box.js';
import {Text} from './text.js';

export interface KeyValue {
  key: string;
  value: string | number;
  tone?: Tone;
}

export interface KeyValueListProps {
  items: readonly KeyValue[];
  /** All values start in the same column. */
  alignValues?: boolean;
  /** Right after the key, like a colon. */
  separator?: string;
  /** Where a log gets it. */
  logTo?: 'stdout' | 'stderr';
}

/** Facts about one thing: `Region  Frankfurt`. In a narrow place the key stands above its value. */
export function KeyValueList({items, alignValues = true, separator = '', logTo = 'stdout'}: KeyValueListProps) {
  const {columns, name} = useWidth();
  const facts = items.map(({key, value, tone}) => ({key: safeText(key) + separator, value: safeText(String(value)), tone}));
  const isLines = useLog({to: logTo, text: items.map(({key, value}) => `${key}: ${String(value)}`).join('\n')});
  if (isLines) return null;
  const widest = Math.max(0, ...facts.map(({key}) => textWidth(key)));
  // Next to each other a value needs some room of its own.
  const isStacked = name === 'compact' && facts.some(({value}) => widest + 6 + textWidth(value) > columns);
  return (
    <Box flexDirection="column" flexShrink={0}>
      {facts.map(({key, value, tone}, i) => {
        const indent = isStacked ? 2 : 2 + (alignValues ? widest : textWidth(key)) + 2;
        const lines = wrapText(value, Math.max(8, columns - indent - 2));
        return (
          <Box key={i} flexDirection={isStacked ? 'column' : 'row'}>
            <Box width={isStacked ? undefined : indent} flexShrink={0}><Text tone="muted">{`  ${key}`}</Text></Box>
            <Box flexDirection="column">{lines.map(({text}, row) => <Text key={row} tone={tone}>{isStacked ? `  ${text}` : text || ' '}</Text>)}</Box>
          </Box>
        );
      })}
    </Box>
  );
}
