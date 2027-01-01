// slashui option-rows 0.1.0 https://slashui.dev/docs/option-rows
import {oneLine, textWidth, truncateText, useCapabilities, useCaret, useTheme, useWidth, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Text} from './text.js';

export interface OptionRow {
  id: string;
  label: string;
  /** Beside the label, quieter. */
  hint?: string;
  /** On the right, like a shortcut. */
  right?: string;
  /** Before the label, like a tick. */
  mark?: Span;
  focused: boolean;
  disabled?: boolean;
  /** The name of a group. It starts further to the left than what's in it. */
  heading?: boolean;
}

export interface OptionRowsProps {
  rows: readonly OptionRow[];
  above: number;
  below: number;
  /** The longest label of all, so the hints don't move while the list does. */
  labelWidth: number;
  /** Always this high, so what's below never moves. */
  height?: number;
}

/** A list with a pointer. The first and the last row say how much more there is. */
export function OptionRows({rows, above, below, labelWidth, height}: OptionRowsProps) {
  const {icons, unicode, edge, style} = useTheme();
  const {columns} = useWidth();
  const cut = (text: string, width: number) => truncateText(oneLine(text), width, {ascii: !unicode});
  const marks = Math.max(0, ...rows.map(({mark}) => (mark ? textWidth(mark.text) + 1 : 0)));
  const right = Math.max(0, ...rows.map(row => (row.right ? textWidth(row.right) + 2 : 0)));
  const longest = Math.min(labelWidth, rows.some(({hint}) => hint) ? Math.floor(columns / 2) : columns - 2 - marks - right);
  const hintWidth = columns - 2 - marks - longest - right - 4;
  return (
    <Box flexDirection="column" minHeight={height} flexShrink={0}>
      {above > 0 && <Text tone="muted">{`  ${above} more`}</Text>}
      {rows.map(({label, hint, mark, focused, disabled, heading, ...row}, i) => {
        if (heading) return <Text key={i} tone="muted" wrap="truncate">{cut(label, columns)}</Text>;
        const name = cut(label, longest);
        const tone = focused ? 'accent' : disabled ? 'muted' : 'default';
        const more = hint && hintWidth >= 8 ? `    ${cut(hint, hintWidth)}` : '';
        const used = 2 + marks + longest + textWidth(more);
        return (
          <Text key={i} wrap="truncate" {...(focused && edge('selection') && style('default', 'selection'))}>
            <Text tone={tone} bold={focused}>{focused ? `${icons.pointer} ` : '  '}</Text>
            {mark && <Text tone={mark.tone}>{`${mark.text} `}</Text>}
            <Text tone={tone} bold={focused}>{name}</Text>
            {' '.repeat(Math.max(0, longest - textWidth(name)))}
            {more && <Text tone="muted">{more}</Text>}
            {row.right && <Text tone="muted">{`${' '.repeat(Math.max(2, columns - used - textWidth(row.right)))}${row.right}`}</Text>}
            {!row.right && focused && edge('selection') && ' '.repeat(Math.max(0, columns - used))}
          </Text>
        );
      })}
      {below > 0 && <Text tone="muted">{`  ${below} more`}</Text>}
    </Box>
  );
}

export interface SearchRowProps {
  /** What the hook of the list gives you, with where the cursor is. */
  query: {text: string; x: number};
  placeholder: string;
  /** It has the keys, so the cursor is here. */
  active?: boolean;
}

/** What someone searches for, above the list. A slash says it's a search, and a line says where the list starts. */
export function SearchRow({query: {text, x}, placeholder, active = true}: SearchRowProps) {
  const {icons, reader} = useTheme();
  const {rows} = useCapabilities();
  const {columns} = useWidth();
  // The end of a long search shows, because that's where someone types.
  let shown = text;
  while (textWidth(shown) > columns - 3) shown = shown.slice(1);
  const box = useCaret(active ? {x: 2 + Math.max(0, x - textWidth(text) + textWidth(shown)), y: 0} : undefined);
  return (
    <Box ref={box} flexDirection="column" flexShrink={0}>
      <Text wrap="truncate">
        <Text tone="muted">/ </Text>
        {text ? shown : <Text tone="muted" truncate="end" maxWidth={columns - 2}>{placeholder}</Text>}
      </Text>
      {rows >= 16 && !reader && <Text tone="subtle">{icons.line.repeat(columns)}</Text>}
    </Box>
  );
}

/** For `labelWidth`. */
export const longestOf = (labels: readonly string[]) => Math.max(0, ...labels.map(label => textWidth(oneLine(label))));
