import {Box, Text, type DOMElement} from 'ink';
import {useEffect, useRef, useState} from 'react';
import {startApp} from '../src/app/render-app.js';
import {useScreen} from '../src/app/screen.js';
import {useCaret} from '../src/input/caret.js';
import {Scrollback, type Drawing, type DrawAt} from '../src/history/scrollback.js';
import {makeTerm} from '../src/testing/index.js';
import {wrapText} from '../src/text/width.js';

process.setMaxListeners(0); // many apps at once in one process, only here

export type Entry =
  | {id: string; kind: 'text'; text: string; done: boolean}
  | {id: string; kind: 'tools'; calls: {name: string; running: boolean}[]; done: boolean};

export function draw(entry: Entry, {width, from}: DrawAt): Drawing {
  if (entry.kind === 'tools') {
    const calls = entry.calls.slice(from);
    const open = calls.findIndex(call => call.running);
    return {blocks: calls.map((call, i) => ({key: call.name, node: <Text>{call.running ? '◌' : '✓'} {call.name}</Text>, end: from + i + 1})), settled: open === -1 ? calls.length : open, done: entry.done};
  }
  const rows = wrapText(entry.text.slice(from), width - 2);
  return {blocks: rows.map(row => ({key: String(from + row.end), node: <Text wrap="truncate">{row.text || ' '}</Text>, end: from + row.end})), settled: entry.done ? rows.length : rows.length - 1, done: entry.done};
}

export const log = (entry: Entry) => entry.kind === 'text' ? {to: 'stdout' as const, text: entry.text} : {to: 'stderr' as const, text: entry.calls.map(call => `[ok] ${call.name}`).join('\n')};

export type Look = 'frame' | 'bar';
export interface Controls {entries?: (entries: Entry[]) => void; draft?: (draft: string) => void}

export function Turn({look, controls}: {look: Look; controls: Controls}) {
  const [entries, change] = useState<Entry[]>([]);
  const [draft, changeDraft] = useState('');
  useEffect(() => { Object.assign(controls, {entries: change, draft: changeDraft}); }, [controls]);
  return <><Scrollback entries={entries} draw={draw} log={log} /><Prompt look={look} draft={draft} /></>;
}

export function Prompt({look, draft}: {look: Look; draft: string}) {
  const {width} = useScreen();
  const box = useRef<DOMElement>(null);
  useCaret(box, {x: 4 + draft.length, y: look === 'frame' ? 1 : 0});
  const line = '─'.repeat(width - 2);
  const rows = look === 'frame' ? [`╭${line}╮`, `│ ❯ ${draft}`.padEnd(width - 1) + '│', `╰${line}╯`] : [`┃ ❯ ${draft}`];
  return <Box ref={box} flexDirection="column" flexShrink={0}>{rows.map((row, i) => <Text key={i} wrap="truncate">{row}</Text>)}<Text>  Working   esc stop</Text></Box>;
}

export const words = Array.from({length: 330}, (_, i) => 'w' + String(i).padStart(4, '0'));

export function start(columns: number, rows: number, options: {look?: Look; before?: number; terminal?: string; columns?: number; delay?: number; pager?(text: string): Promise<void>} = {}) {
  const term = makeTerm(columns, rows, {delay: options.delay});
  if (options.columns !== undefined) term.stdout.columns = options.columns;
  for (let i = 0; i < (options.before ?? 0); i++) term.stdout.write(`shell line ${i}\n`);
  const controls: Controls = {};
  const app = startApp(<Turn look={options.look ?? 'frame'} controls={controls} />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {TERM: 'xterm-256color', TERM_PROGRAM: options.terminal ?? 'vscode', SLASHTUI_THEME: 'dark'}, pager: options.pager});
  const entries: Entry[] = [];
  return {
    term, app,
    /** Tests in one file share the process's console, so wait until this app has given it back. */
    stop: async () => { app.unmount(); await app.waitUntilExit(); },
    put(entry: Entry) { const at = entries.findIndex(({id}) => id === entry.id); if (at === -1) entries.push(entry); else entries[at] = entry; controls.entries!([...entries]); },
    list: (all: Entry[]) => controls.entries!(all),
    draft: (text: string) => controls.draft!(text),
  };
}

/** What went wrong on screen, as numbers a test can compare. */
export function problems(term: ReturnType<typeof makeTerm>, {look = 'frame', before = 0}: {look?: Look; before?: number} = {}) {
  const text = term.text();
  const count = (word: string) => text.split(word).length - 1;
  const pieces = text.split('\n').filter(row => /[╭╮╰╯│┃]|Working|^─+$/.test(row)).length;
  return {
    repeated: words.filter(word => count(word) > 1).length,
    missing: words.filter(word => count(word) === 0).length,
    leftBehind: pieces - (look === 'frame' ? 4 : 2),
    shellLinesLost: Array.from({length: before}, (_, i) => i).filter(i => text.split('\n').filter(row => row === `shell line ${i}`).length !== 1).length,
  };
}
export const clean = {repeated: 0, missing: 0, leftBehind: 0, shellLinesLost: 0};
