import {Box, Static} from 'ink';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {useScreen} from '../app/screen.js';
import {useSession} from '../app/session.js';
import {useFullView} from './full-view.js';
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

export interface LogLine {
  to: 'stdout' | 'stderr';
  text: string;
}

export interface ScrollbackProps<Entry extends {id: string}> {
  /** An id is never used twice, and never a place in the list. */
  entries: readonly Entry[];
  draw(entry: Entry, at: DrawAt): Drawing;
  /** Log mode: what a finished entry writes, or null for nothing. */
  log(entry: Entry): LogLine | null;
}

/** The conversation so far. Rows that can't change any more go into the terminal's own history, once. */
export function Scrollback<Entry extends {id: string}>(props: ScrollbackProps<Entry>): ReactNode {
  return useSession().logs ? <LogHistory {...props} /> : <DrawnHistory {...props} />;
}

function DrawnHistory<Entry extends {id: string}>(props: ScrollbackProps<Entry>) {
  const {width, held} = useScreen();
  const [printer] = useState(() => new Printer<Entry>());
  const {printed, live} = printer.advance(props.entries, props.draw, {width, held});
  useFullView(() => <FullHistory {...props} />);
  return (
    <>
      <Static items={printed}>
        {({key, node}) => (
          <Box key={key} flexDirection="column">
            {node}
          </Box>
        )}
      </Static>
      <Box flexDirection="column" flexShrink={1} overflowY="hidden" justifyContent="flex-end">
        {live.map(({key, node}) => (
          <Box key={key} flexShrink={0} flexDirection="column">
            {node}
          </Box>
        ))}
      </Box>
    </>
  );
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

function LogHistory<Entry extends {id: string}>({entries, draw, log}: ScrollbackProps<Entry>) {
  const {write} = useSession();
  const written = useRef(new Set<string>());
  useEffect(() => {
    const next = entries.findLastIndex(({id}) => written.current.has(id)) + 1;
    for (const entry of entries.slice(next)) {
      if (!draw(entry, {width: Infinity, from: 0}).done) return;
      written.current.add(entry.id);
      const line = log(entry);
      if (line) write(line.text, line.to);
    }
  });
  return null;
}
