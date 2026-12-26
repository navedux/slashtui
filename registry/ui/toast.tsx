// slashtui toast 0.1.0 https://slashui.dev/docs/toast
import {safeText, textWidth, truncateText, useTheme, useToasts, useWidth, wrapText, type ToastInput} from '@slashtui/core';
import {Box} from './box.js';
import {keyName} from './key-hints.js';
import {Text} from './text.js';

/** Every short message there is right now, at most three. Put it once, below everything else, so nothing moves when one comes or goes. */
export function Toasts() {
  const toasts = useToasts();
  const {reader} = useTheme();
  if (reader || toasts.length === 0) return null; // someone who listens has heard it
  return (
    <Box flexDirection="column" flexShrink={0}>
      {toasts.map(({id, ...toast}) => <Toast key={id} {...toast} />)}
    </Box>
  );
}

export type ToastProps = Pick<ToastInput, 'message' | 'description' | 'tone' | 'action'>;

const marks = {info: 'info', success: 'success', warning: 'warning', danger: 'error'} as const;

/** One of them. Show it with useToast() from @slashtui/core. */
export function Toast({message, description = '', tone = 'info', action}: ToastProps) {
  const {icons, unicode} = useTheme();
  const {columns} = useWidth();
  const key = action && {name: keyName(action.key, unicode), does: ` ${action.label}`};
  /** A long one never pushes what someone types off the screen. */
  const short = (text: string, most: number) => {
    const rows = wrapText(safeText(text), columns - 4).map(row => row.text);
    if (rows.length <= most) return rows;
    return [...rows.slice(0, most - 1), truncateText(`${rows[most - 1]!.trimEnd()} ${rows[most]!}`, columns - 4, {ascii: !unicode})];
  };
  const rows = short(message, 3);
  const last = rows.at(-1)!;
  // The key stands behind the last word, or on a row of its own.
  const isBeside = key && 2 + textWidth(last) + 3 + textWidth(key.name + key.does) <= columns - 2;
  const keyText = key && <Text>{key.name}<Text tone="muted">{key.does}</Text></Text>;
  return (
    <Box flexDirection="column">
      {rows.map((row, i) => (
        <Text key={i} wrap="truncate">
          <Text tone={tone}>{i === 0 ? `${icons[marks[tone]]} ` : '  '}</Text>
          {row}
          {i === rows.length - 1 && isBeside && <>{'   '}{keyText}</>}
        </Text>
      ))}
      {description && short(description, 2).map((row, i) => <Text key={i} tone="muted">{`  ${row}`}</Text>)}
      {key && !isBeside && <Text wrap="truncate">{'  '}{keyText}</Text>}
    </Box>
  );
}
