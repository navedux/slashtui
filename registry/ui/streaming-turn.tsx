// slashui streaming-turn 0.1.0 https://slashui.dev/docs/streaming-turn
import {markdownLines, plainMarkdown, safeText, useLog, useSteady, useTheme, useWidth, wrapSpans, type ActiveTheme, type Block, type DrawAt, type Drawing, type LogLine, type Span} from '@slashtui/core';
import {Fragment, useEffect, useRef} from 'react';
import {Line} from './text.js';

export type TurnStatus = 'streaming' | 'done' | 'error' | 'cancelled';

export interface Turn {
  role: 'assistant' | 'user' | 'system';
  /** Everything received so far. */
  content: string;
  status: TurnStatus;
  /** For example the model's name. */
  label?: string;
  /** A still mark at the end while words arrive. It's there when nobody says anything. */
  showCaret?: boolean;
  /** When nobody says it, only the assistant's words are Markdown. */
  markdown?: boolean;
  /** What went wrong, for the status "error". */
  error?: string;
}

export interface StreamingTurnProps extends Turn {
  onDone?(): void;
}

/** One message, while it arrives and after. In a Transcript it prints itself row by row. */
export function StreamingTurn({onDone, ...turn}: StreamingTurnProps) {
  const {columns} = useWidth();
  const theme = useTheme();
  const content = useSteady(turn.content);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (turn.status === 'done') done.current?.();
  }, [turn.status]);
  if (useLog(turn.status === 'streaming' ? null : logTurn(turn))) return null;
  return drawTurn({...turn, content}, {width: columns, from: 0}, theme).blocks.map(({key, node}) => <Fragment key={key}>{node}</Fragment>);
}

/** The rows of a message, and how many of them can't change any more. */
export function drawTurn(turn: Turn, {width, from}: DrawAt, theme: ActiveTheme): Drawing {
  const {role, status, label, showCaret = true, markdown = role === 'assistant', error} = turn;
  const {icons, maxWidth} = theme;
  const room = Math.min(width, maxWidth) - 4; // words start two cells in, and stop two before the edge
  const content = safeText(turn.content);
  const done = status !== 'streaming';

  const rows: {spans: Span[]; end: number}[] = [];
  let settled = 0;
  if (markdown) {
    const drawn = markdownLines(content, {width: room, from, done, icons});
    rows.push(...drawn.lines);
    settled = drawn.settled;
  } else if (content.length > from) {
    const look: Omit<Span, 'text'> = role === 'user' ? {tone: 'user', bold: true} : {tone: 'muted'};
    rows.push(...wrapSpans([{text: content.slice(from), ...look}], room).map(({spans, end}) => ({spans, end: from + end})));
    settled = rows.length - 1;
  }
  if (!done && rows.length > 0) {
    // The last row waits, because the mark at its end must never go into history.
    settled = Math.min(settled, rows.length - 1);
    if (showCaret) rows.at(-1)!.spans = [...rows.at(-1)!.spans, {text: icons.end, tone: 'muted'}];
  }

  const start = (isFirst: boolean): Span => ({text: role === 'user' && isFirst ? `${icons.pointer} ` : '  ', tone: 'muted'});
  const blocks: Block[] = rows.map(({spans, end}, i) => ({
    key: String(i),
    // Your own words stand on a band, so they are easy to find when you scroll back.
    node: <Line painted={role === 'user' && room + 4} spans={spans.length > 0 ? [start(from === 0 && i === 0), ...spans] : []} />,
    end,
  }));
  if (label && from === 0 && blocks[0]) {
    blocks[0].node = <><Line spans={[{text: `  ${label}`, tone: 'muted'}]} />{blocks[0].node}</>;
  }
  if (status === 'error') blocks.push(endMark(`${icons.error} `, 'danger', error ?? 'Stopped by an error', content.length));
  if (status === 'cancelled') blocks.push(endMark(`${icons.stopped} `, 'muted', 'Stopped', content.length));
  return {blocks, settled: done ? blocks.length : settled, done};
}

const endMark = (mark: string, tone: 'danger' | 'muted', words: string, end: number): Block => ({
  key: 'end',
  node: <Line spans={[{text: mark, tone}, {text: safeText(words).replaceAll('\n', ' '), tone: tone === 'muted' ? tone : 'default'}]} />,
  end,
});

/** Only the assistant's words, so `agent "fix it" > answer.txt` holds the answer and nothing else. */
export function logTurn({role, content, status, error}: Turn): LogLine | null {
  if (status === 'error') return {to: 'stderr', text: `[error] ${safeText(error ?? 'Stopped by an error')}`};
  const text = content.trimEnd(); // cleaned when it's written, where tabs stay tabs
  if (role === 'user') return {to: 'reader', text: `You: ${text}`};
  const end = status === 'cancelled' ? '\nStopped' : '';
  return role === 'assistant' && text ? {to: 'stdout', text, spoken: plainMarkdown(safeText(text)) + end} : null;
}
