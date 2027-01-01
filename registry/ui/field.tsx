// slashui field 0.1.0 https://slashui.dev/docs/field
import {oneLine, safeText, spansWidth, textWidth, useCapabilities, useCaret, useOwnHints, useTheme, useWidth, wrapText, type Question, type Span, type TextEntry} from '@slashtui/core';
import type {ReactNode} from 'react';
import {Box, useInside} from './box.js';
import {KeyHints} from './key-hints.js';
import {Text} from './text.js';

export interface FieldProps {
  label: string;
  /** What the hook of the input gives you. */
  question: Question;
  /** One row under the frame. It makes room when something is wrong. */
  hint?: string;
  /** Shown while something else has the keys. */
  value?: string;
  titleRight?: readonly Span[];
  disabled?: boolean;
  children: ReactNode;
}

/** Around every input: a frame while it has the keys, one row while it waits, and one quiet row when it's answered. */
export function Field({label, question: {focused, answer, error, hidden}, hint, value = '', titleRight = [], disabled = false, children}: FieldProps) {
  const {icons, border} = useTheme();
  const {rows} = useCapabilities();
  const inside = useInside();
  const hints = useOwnHints();
  if (hidden) return null;
  if (answer !== undefined) return <Answered label={label} value={answer} />;
  if (!focused) return <Row mark={disabled ? ' ' : icons.waiting} label={label} value={value} tone="muted" />;
  const framed = rows >= 12;
  // A question that's too long for the title goes under it, whole.
  const asked = safeText(label);
  const fits = !asked.includes('\n') && textWidth(asked) + 2 <= inside - (titleRight.length > 0 ? spansWidth(titleRight) + 2 : 0);
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Box border={framed || 'none'} focused={!error} tone="danger" title={fits ? asked : undefined} titleRight={titleRight}>
        {!fits && wrapText(asked, inside).map(({text}, i) => <Text key={i}>{text}</Text>)}
        {children}
      </Box>
      {error ? <Under text={error} mark={icons.error} tone="danger" /> : hint && <Under text={hint} tone="muted" />}
      {framed && (border === 'bar' || border === 'none') && hints.length > 0 && <Box height={1} />}
      {hints.length > 0 && <KeyHints hints={hints} />}
    </Box>
  );
}

/** What's wrong is never cut, because it says how to fix it. */
function Under({text, mark, tone}: {text: string; mark?: string; tone: 'danger' | 'muted'}) {
  const {columns} = useWidth();
  const lead = mark ? `${mark} ` : '';
  const rows = wrapText(safeText(text), columns - 4 - textWidth(lead));
  return (
    <Box flexDirection="column">
      {rows.map((row, i) => <Text key={i} tone={tone}>{`  ${i === 0 ? lead : ' '.repeat(textWidth(lead))}${row.text}`}</Text>)}
    </Box>
  );
}

export interface AnsweredProps {
  label: string;
  value: string;
}

/** A question that has its answer: `✓ Project name  atlas`. */
export function Answered({label, value}: AnsweredProps) {
  const {icons} = useTheme();
  return <Row mark={icons.success} label={label} value={value} tone="success" />;
}

function Row({mark, label, value, tone}: {mark: string; label: string; value: string; tone: 'success' | 'muted'}) {
  const {columns} = useWidth();
  const {icons} = useTheme();
  const [first = '', ...rest] = safeText(value).split('\n');
  const answer = rest.length > 0 ? `${first} ${icons.cut}` : first;
  const asked = oneLine(label);
  const room = columns - 5 - textWidth(mark); // three for the gaps, and two that always stay free
  // A long question gets shorter before a short answer does.
  const width = Math.min(textWidth(answer), Math.max(room - textWidth(asked), 12));
  return (
    <Text wrap="truncate">
      <Text tone={tone}>{`${mark} `}</Text>
      <Text tone="muted" truncate="end" maxWidth={room - width}>{asked}</Text>
      {'  '}
      <Text tone={tone === 'muted' ? 'muted' : 'default'} truncate="end" maxWidth={width}>{answer}</Text>
    </Text>
  );
}

export interface TypedProps {
  /** What useTextEntry() gives you. */
  entry: Pick<TextEntry, 'rows' | 'empty' | 'caret' | 'above' | 'error'>;
  placeholder?: string;
}

/** What someone types, with the terminal's own cursor in it. The line under it says that this is the place. In a frame it isn't needed. */
export function Typed({entry: {rows, empty, caret, above, error}, placeholder = ''}: TypedProps) {
  const {icons, border, reader} = useTheme();
  const isLined = useCapabilities().rows >= 16 && border === 'none' && !reader;
  const {columns} = useWidth();
  const box = useCaret(caret && {x: caret.x + 2, y: caret.y});
  return (
    <Box ref={box} flexDirection="column">
      {rows.map((row, i) => (
        <Text key={i} wrap="truncate">
          {i === 0 && above === 0 ? `${icons.pointer} ` : '  '}
          {empty ? <Text tone="muted" truncate="end" maxWidth={columns - 2}>{placeholder}</Text> : row}
        </Text>
      ))}
      {isLined && <Text tone={error ? 'danger' : 'subtle'}>{icons.line.repeat(columns)}</Text>}
    </Box>
  );
}
