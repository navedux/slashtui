// slashtui transcript 0.1.0 https://slashui.dev/docs/transcript
import {Scrollback, safeText, useTheme, wrapSpans, type ActiveTheme, type DrawAt, type Drawing, type LogLine, type Tone} from '@slashtui/core';
import type {ReactNode} from 'react';
import {Box} from './box.js';
import {drawTurn, logTurn, type TurnStatus} from './streaming-turn.js';
import {Line, Text} from './text.js';
import {CallRows, firstRunning, hasEnded, logCall, wordColumn, type ToolCall} from './tool-call-tree.js';

export type TranscriptEntry =
  | {id: string; kind: 'user'; text: string}
  | {id: string; kind: 'assistant'; text: string; status: TurnStatus; label?: string; error?: string}
  | {id: string; kind: 'tools'; calls: ToolCall[]}
  | {id: string; kind: 'note'; text: string; tone?: Tone}
  | {id: string; kind: 'custom'; node: ReactNode; done: boolean; text: string}; // the text is for logs

export interface TranscriptProps {
  /** One list. Add to it, and change the last ones. What's finished goes into the terminal's history by itself. */
  entries: TranscriptEntry[];
  maxOutputLines?: number;
  /** What stands under the last entry while the agent works, like a plan. When the window is full it gives way, so a question stays in view. */
  children?: ReactNode;
}

/** Every call is a piece of its own, so calls can be added to a group at any time. */
type Piece = {id: string; gap: boolean} & (
  | Exclude<TranscriptEntry, {kind: 'tools'}>
  | {kind: 'call'; call: ToolCall; column: number; running?: string}
);

const toPieces = (entries: TranscriptEntry[]): Piece[] =>
  entries.flatMap((entry, at): Piece[] => {
    if (entry.kind !== 'tools') return [{...entry, gap: at > 0}];
    const group = {column: wordColumn(entry.calls), running: firstRunning(entry.calls)};
    return entry.calls.map((call, i) => ({kind: 'call', id: `${entry.id}:${call.id}`, call, gap: at > 0 && i === 0, ...group}));
  });

/** The conversation so far. To add your own kind of entry: one more line in TranscriptEntry, drawPiece and logPiece. */
export function Transcript({entries, maxOutputLines = 8, children}: TranscriptProps) {
  const theme = useTheme();
  const draw = (piece: Piece, at: DrawAt): Drawing => {
    const drawing = drawPiece(piece, at, theme, maxOutputLines);
    const [first] = drawing.blocks;
    // The empty row between two entries belongs to the second one, so it's printed together with it.
    if (first && at.from === 0 && piece.gap && theme.gap > 0) first.node = <><Text> </Text>{first.node}</>;
    return drawing;
  };
  return (
    <Scrollback entries={toPieces(entries)} draw={draw} log={logPiece}>
      {entries.length > 0 && <Box height={theme.gap} />}
      {children}
    </Scrollback>
  );
}

function drawPiece(piece: Piece, at: DrawAt, theme: ActiveTheme, maxOutputLines: number): Drawing {
  const width = Math.min(at.width, theme.maxWidth);
  const one = (node: ReactNode, done: boolean): Drawing => {
    const blocks = at.from === 0 ? [{key: 'all', node, end: 1}] : [];
    return {blocks, settled: done ? blocks.length : 0, done};
  };
  switch (piece.kind) {
    case 'user':
      return drawTurn({role: 'user', content: piece.text, status: 'done'}, at, theme);
    case 'assistant':
      return drawTurn({...piece, role: 'assistant', content: piece.text}, at, theme);
    case 'call': {
      const {call, column, running} = piece;
      return one(<CallRows call={call} width={width} column={column} running={running} maxOutputLines={maxOutputLines} full={at.full} />, hasEnded(call));
    }
    case 'note': {
      const rows = wrapSpans([{text: safeText(piece.text), tone: piece.tone ?? 'muted'}], width - 4);
      return one(rows.map(({spans}, i) => <Line key={i} spans={[{text: '  '}, ...spans]} />), true);
    }
    case 'custom':
      return one(piece.node, piece.done);
  }
}

/** The assistant's words go to stdout. Everything about the work goes to stderr. */
function logPiece(piece: Piece): LogLine | null {
  switch (piece.kind) {
    case 'user':
      return logTurn({role: 'user', content: piece.text, status: 'done'});
    case 'assistant':
      return logTurn({...piece, role: 'assistant', content: piece.text});
    case 'call':
      return {to: 'stderr', text: logCall(piece.call)};
    case 'note':
      return {to: 'stderr', text: `[info] ${safeText(piece.text)}`};
    case 'custom':
      return piece.text ? {to: 'stderr', text: piece.text} : null;
  }
}
