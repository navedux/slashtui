import {Box, Static} from 'ink';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {useScreen} from '../app/screen.js';
import {useSession, type LogLine} from '../app/session.js';
import {useWidth, useWindowRows} from '../app/width.js';
import {useSteady} from '../motion/steady.js';
import {useFullView} from './full-view.js';
import {giveWay} from './give-way.js';
import {Printer} from './printer.js';

export interface Block {
  key: string;
  node: ReactNode;
  /** Position in the entry just after this block. */
  end: number;
}

export interface Drawing {
  blocks: Block[];
  /** How many of these can never change again. */
  settled: number;
  /** Nothing more will be added to this entry. */
  done: boolean;
}

export interface DrawAt {
  width: number;
  /** Draw only what comes after this position. */
  from: number;
  /** The full conversation: cut nothing. */
  full?: boolean;
}

export interface ScrollbackProps<Entry extends {id: string}> {
  /** An id is never used twice, and never a place in the list. */
  entries: readonly Entry[];
  draw(entry: Entry, at: DrawAt): Drawing;
  /** What a finished entry writes in a log and for a screen reader, or null for nothing. */
  log(entry: Entry): LogLine | null;
  /** Stands under the last entry, like a plan. When the window is full it gives way too, after the rows above it. */
  children?: ReactNode;
}

/** The conversation so far. Rows that can't change any more go into the terminal's own history, once. */
export function Scrollback<Entry extends {id: string}>(props: ScrollbackProps<Entry>): ReactNode {
  const {logs, reader, fullScreen} = useSession();
  if (logs) return <TextHistory {...props} />;
  if (reader) return <ReadHistory {...props} />;
  return fullScreen ? <KeptHistory {...props} /> : <DrawnHistory {...props} />;
}

function DrawnHistory<Entry extends {id: string}>(props: ScrollbackProps<Entry>) {
  const {width, held} = useScreen();
  const [printer] = useState(() => new Printer<Entry>());
  const {printed, live} = printer.advance(useSteady(props.entries), props.draw, {width, held});
  useFullView(() => <FullHistory {...props} />, props.entries.length > 0);
  return (
    <>
      {/* A box that aligns to its end would move it up, and Ink cuts off what is above the top. */}
      <Static items={printed} style={{top: 0}}>
        {({key, node}) => (
          <Box key={key} flexDirection="column">
            {node}
          </Box>
        )}
      </Static>
      <End blocks={live}>{props.children}</End>
    </>
  );
}

/** The last rows of a conversation. When there's no room, the rows at the top go first. */
function End({blocks, children}: {blocks: readonly Pick<Block, 'key' | 'node'>[]; children: ReactNode}) {
  return (
    <Box ref={giveWay} flexDirection="column" flexShrink={1} overflowY="hidden" justifyContent="flex-end">
      {blocks.map(({key, node}) => (
        <Box key={key} flexShrink={0} flexDirection="column">
          {node}
        </Box>
      ))}
      <Box flexShrink={0} flexDirection="column">
        {children}
      </Box>
    </Box>
  );
}

/** An app with the whole window has no history of the terminal to print into. So as much of the end stays as there are rows. */
function KeptHistory<Entry extends {id: string}>(props: ScrollbackProps<Entry>) {
  const {full: width} = useWidth();
  const rows = useWindowRows();
  const entries = useSteady(props.entries);
  let blocks: Pick<Block, 'key' | 'node'>[] = [];
  for (const entry of entries.toReversed()) {
    if (blocks.length >= rows) break;
    blocks = [...props.draw(entry, {width, from: 0}).blocks.slice(-rows).map(({key, node}) => ({key: `${entry.id} ${key}`, node})), ...blocks];
  }
  useFullView(() => <FullHistory {...props} />, props.entries.length > 0);
  return <End blocks={blocks}>{props.children}</End>;
}

function FullHistory<Entry extends {id: string}>({entries, draw}: ScrollbackProps<Entry>) {
  const {columns} = useScreen();
  return entries.map(entry => (
    <Box key={entry.id} flexDirection="column">
      {draw(entry, {width: columns, from: 0, full: true}).blocks.map(({key, node}) => (
        <Box key={key} flexDirection="column">
          {node}
        </Box>
      ))}
    </Box>
  ));
}

function ReadHistory<Entry extends {id: string}>(props: ScrollbackProps<Entry>) {
  useFullView(() => <FullHistory {...props} />, props.entries.length > 0);
  return <TextHistory {...props} />;
}

function TextHistory<Entry extends {id: string}>({entries, draw, log, children}: ScrollbackProps<Entry>) {
  const {write} = useSession();
  const written = useRef(new Set<string>());
  const hasAnswered = useRef(false);
  useEffect(() => {
    const next = entries.findLastIndex(({id}) => written.current.has(id)) + 1;
    for (const entry of entries.slice(next)) {
      if (!draw(entry, {width: Infinity, from: 0}).done) return;
      written.current.add(entry.id);
      const line = log(entry);
      if (!line) continue;
      // One answer after another is one text: an empty line stands between them.
      const isNext = line.to === 'stdout' && hasAnswered.current;
      write(isNext ? {...line, text: `\n${line.text}`, spoken: line.spoken ?? line.text} : line);
      hasAnswered.current ||= line.to === 'stdout';
    }
  });
  return children;
}
