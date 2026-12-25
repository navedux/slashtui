import {useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore} from 'react';
import {useScreen} from '../app/screen.js';
import {useSession} from '../app/session.js';
import {useFocusable, useLayer, useScope} from '../keys/hooks.js';
import type {KeyPress} from '../keys/press.js';
import type {Hint, KeyBinding} from '../keys/router.js';
import {useStore} from '../store.js';
import {safeText} from '../text/safe.js';
import {draftOf, edit, editKeys, emptyDraft, insert, layoutDraft, moveRow, plainInput, type Draft, type EditCommand} from './draft.js';

export interface Command {
  id: string;
  label: string;
  hint?: string;
  shortcut?: string;
  group?: string;
  keywords?: string[];
  disabled?: boolean;
  run?(): void;
}

export interface Mention {
  id: string;
  label: string;
  hint?: string;
}

export interface PromptMessage {
  text: string;
  mentions: Mention[];
}

export interface PromptOptions {
  /** Cells for the text itself, without frame and pointer. */
  width: number;
  /** More rows than this scroll. */
  maxRows?: number;
  onSubmit(message: PromptMessage): void;
  value?: string;
  defaultValue?: string;
  onChange?(value: string): void;
  /** The / menu. */
  commands?: readonly Command[];
  /** The @ menu. */
  mentions?(query: string): Mention[] | Promise<Mention[]>;
  /** Earlier messages, newest last. The ones sent now are added by themselves. */
  history?: readonly string[];
  modes?: readonly {id: string; label: string}[];
  mode?: string;
  onModeChange?(id: string): void;
  /** The agent is working. Messages wait in a queue. */
  busy?: boolean;
  /** Leave it out and the prompt keeps the queue itself. */
  queue?: readonly PromptMessage[];
  onQueueChange?(queue: PromptMessage[]): void;
  onInterrupt?(): void;
  disabled?: boolean;
}

export interface PromptMenu {
  kind: 'commands' | 'mentions';
  /** The ones in view. */
  items: {id: string; name: string; hint: string | undefined; focused: boolean}[];
  above: number;
  below: number;
  loading: boolean;
}

export interface Prompt {
  /** A card is in its place. Draw nothing. */
  hidden: boolean;
  empty: boolean;
  rows: string[];
  /** Rows out of view. */
  above: number;
  below: number;
  /** Inside `rows`. */
  caret: {x: number; y: number} | undefined;
  menu: PromptMenu | undefined;
  queue: readonly PromptMessage[];
  mode: {id: string; label: string} | undefined;
  /** Ctrl+C was pressed once. A second time leaves. */
  leaving: boolean;
}

/** Longer pastes are shown as one mark, and sent whole. */
const longPaste = 10;
/** How long "Press ctrl+c again to exit" stays. */
const leavingMs = 2000;
/** The app gets this long to say it's busy before the next message goes out. */
const nextMs = 50;

interface State {
  draft: Draft;
  /** What the marks in the draft stand for. */
  pastes: readonly string[];
  /** The column Up and Down try to keep. */
  goal?: number;
  picked: readonly Mention[];
  /** The item the pointer is on, as long as the search stays the same. */
  pointer: {search: string; at: number};
  /** Esc closed the menu for the word that starts here. */
  closedAt?: number;
  found: {query: string; items: readonly Mention[]} | undefined;
  /** Sent messages, and drafts that were cleared or left behind. */
  kept: readonly string[];
  /** Going through earlier messages. `draft` is what was there before. */
  earlier?: {at: number; draft: Draft; pastes: readonly string[]};
  queue: readonly PromptMessage[];
  mode: string | undefined;
  leaving: boolean;
}

const firstMark = 0x10_00_00;
const marks = /[\u{100000}-\u{10fffd}]/gu;
const pasteOf = (mark: string, pastes: readonly string[]) => pastes[mark.codePointAt(0)! - firstMark] ?? '';
const wholeText = ({draft, pastes}: Pick<State, 'draft' | 'pastes'>) => draft.text.replace(marks, mark => pasteOf(mark, pastes));
const lineCount = (text: string) => text.split('\n').length;
const oneLine = (text: string) => safeText(text).replaceAll(/\s*\n\s*/g, ' ');

/** The word the menu is about: a command at the very start, or something after @. */
function findSearch({text, at}: Draft): {kind: PromptMenu['kind']; query: string; start: number} | undefined {
  const before = text.slice(0, at);
  if (/^\/\S*$/.test(before)) return {kind: 'commands', query: before.slice(1), start: 0};
  const mention = /(?:^|\s)@([^\s@]*)$/.exec(before);
  return mention ? {kind: 'mentions', query: mention[1]!, start: at - mention[1]!.length - 1} : undefined;
}

/** The best matches first: the name starts with it, then contains it, then it's in the other words. */
export function matchCommands(commands: readonly Command[], query: string): Command[] {
  const wanted = query.toLowerCase();
  const rank = ({id, label, keywords = []}: Command) => {
    const names = [id.toLowerCase(), label.toLowerCase()];
    if (names.some(name => name.startsWith(wanted))) return 0;
    if (names.some(name => name.includes(wanted))) return 1;
    return keywords.some(word => word.toLowerCase().includes(wanted)) ? 2 : 3;
  };
  return commands
    .filter(command => !command.disabled && rank(command) < 3)
    .toSorted((a, b) => rank(a) - rank(b));
}

export function usePrompt(options: PromptOptions): Prompt {
  const {rows: windowRows} = useScreen();
  // In a low window the prompt and its menu take less, so all of it stays in view.
  const menuRows = Math.min(6, Math.max(1, windowRows - 8));
  const {width, value, commands = [], mentions, modes = [], busy = false, disabled = false} = options;
  const {leave} = useSession();
  const {attention, router} = useScope().region;
  const {focused, target} = useFocusable({disabled});
  const [state, store] = useStore(
    (): State => ({
      draft: draftOf(value ?? options.defaultValue ?? ''),
      pastes: [],
      picked: [],
      pointer: {search: '', at: 0},
      found: undefined,
      kept: [],
      queue: [],
      mode: undefined,
      leaving: false,
    }),
  );
  const show = (character: string) => {
    if (character === '\t') return '    ';
    const paste = pasteOf(character, store.get().pastes);
    return paste ? `[Pasted ${lineCount(paste)} lines]` : character;
  };

  // Changing the draft. Everything typed goes through here.
  const change = (draft: Draft, more: Partial<State> = {}) => {
    const before = wholeText(store.get());
    const next = {...store.get(), goal: undefined, leaving: false, ...more, draft};
    if (!draft.text) Object.assign(next, {pastes: [], picked: [], closedAt: undefined});
    store.set(next);
    const after = wholeText(next);
    if (after !== before) options.onChange?.(after);
  };
  /** Done with an earlier message. What someone was writing before that stays within reach of Up. */
  const backToNow = () => {
    const {earlier, kept} = store.get();
    const left = earlier && wholeText(earlier).trim();
    return {earlier: undefined, kept: left ? [...kept, left] : kept};
  };
  const type = ({text, pasted}: KeyPress) => {
    const {draft, pastes} = store.get();
    const more = backToNow();
    const clean = plainInput(text);
    if (!pasted || lineCount(clean) <= longPaste) return change(insert(draft, clean), more);
    const mark = String.fromCodePoint(firstMark + pastes.length);
    change({text: draft.text.slice(0, draft.at) + mark + draft.text.slice(draft.at), at: draft.at + mark.length}, {...more, pastes: [...pastes, clean]});
  };

  // The queue
  const queueNow = () => options.queue ?? store.get().queue;
  const setQueue = (queue: PromptMessage[]) => {
    store.patch({queue});
    options.onQueueChange?.(queue);
  };
  const sendNext = () => {
    const [next, ...rest] = queueNow();
    if (!next) return;
    setQueue(rest);
    options.onSubmit(next);
  };
  const waiting = queueNow().length;
  const latestSend = useRef(sendNext);
  useLayoutEffect(() => {
    latestSend.current = sendNext;
  });
  useEffect(() => {
    if (busy || disabled || waiting === 0) return;
    const timer = setTimeout(() => latestSend.current(), nextMs);
    return () => clearTimeout(timer);
  }, [busy, disabled, waiting]);

  // The menu
  const menuNow = () => {
    const {draft, found, closedAt, pointer} = store.get();
    const search = findSearch(draft);
    if (!search || search.start === closedAt) return undefined;
    if (search.kind === 'commands' ? commands.length === 0 : !mentions) return undefined;
    const isCurrent = found?.query === search.query;
    const items =
      search.kind === 'commands'
        ? matchCommands(commands, search.query).map(({id, label, hint}) => ({id, name: `/${id}`, hint: hint ?? label}))
        : (found?.items ?? []).map(({id, label, hint}) => ({id, name: label, hint}));
    const key = `${search.kind}:${search.query}`;
    const at = pointer.search === key ? Math.min(pointer.at, items.length - 1) : 0;
    return {...search, items, key, at, loading: search.kind === 'mentions' && !isCurrent};
  };
  const menu = disabled ? undefined : menuNow();
  const mentionQuery = menu?.kind === 'mentions' ? menu.query : undefined;
  useEffect(() => {
    if (mentionQuery === undefined || !mentions) return;
    let isLatest = true;
    const arrive = (items: readonly Mention[]) => {
      // A file can be called anything.
      const clean = items.map(item => ({...item, label: oneLine(item.label), hint: item.hint && oneLine(item.hint)}));
      if (isLatest) store.patch({found: {query: mentionQuery, items: clean}});
    };
    const result = mentions(mentionQuery);
    if (Array.isArray(result)) arrive(result);
    else result.then(arrive, () => arrive([]));
    return () => {
      isLatest = false;
    };
    // The function is often written inline. Only the word matters.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [mentionQuery]);
  const point = (by: 1 | -1) => {
    const open = menuNow();
    if (open?.items.length) store.patch({pointer: {search: open.key, at: (open.at + by + open.items.length) % open.items.length}});
  };
  const complete = (runs: boolean) => {
    const open = menuNow();
    const item = open?.items[open.at];
    if (!open || !item || (open.loading && open.kind === 'mentions')) return;
    const {draft, found, picked} = store.get();
    const rest = draft.text.slice(draft.at);
    if (open.kind === 'commands' && runs) {
      const command = commands.find(({id}) => id === item.id)!;
      if (command.run) {
        change({text: rest, at: 0});
        command.run();
        return;
      }
      if (!rest.trim()) {
        change(draftOf(item.name));
        send();
        return;
      }
    }
    const word = open.kind === 'commands' ? item.name : `@${item.name}`;
    const text = `${draft.text.slice(0, open.start)}${word}${rest.startsWith(' ') ? '' : ' '}`;
    const mention = open.kind === 'mentions' ? found?.items.find(({id}) => id === item.id) : undefined;
    change({text: text + rest, at: text.length + (rest.startsWith(' ') ? 1 : 0)}, mention ? {picked: [...picked, mention]} : {});
  };

  // Sending
  const send = () => {
    const {draft, picked} = store.get();
    if (draft.text[draft.at - 1] === '\\') return change(insert(edit(draft, 'deleteBack'), '\n'));
    const text = wholeText(store.get()).trim();
    if (!text) return;
    const used = picked.filter(({label}) => text.includes(`@${label}`));
    const message = {text, mentions: used.filter(({id}, i) => used.findIndex(other => other.id === id) === i)};
    const {kept} = backToNow();
    change(emptyDraft, {kept: [...kept, text], earlier: undefined});
    if (busy || queueNow().length > 0) setQueue([...queueNow(), message]);
    else options.onSubmit(message);
  };

  // Up and down: rows first, then the queue, then earlier messages
  const step = (by: 1 | -1) => {
    const {draft, goal, kept, earlier, pastes, picked} = store.get();
    const moved = moveRow(draft, by, width, goal, show);
    if (moved) return store.patch(moved);
    const last = queueNow().at(-1);
    if (by === -1 && !draft.text && last) {
      setQueue(queueNow().slice(0, -1));
      return change(draftOf(last.text), {picked: [...picked, ...last.mentions]});
    }
    const all = [...(options.history ?? []), ...kept];
    let at = (earlier?.at ?? all.length) + by;
    while (all[at] !== undefined && all[at] === wholeText(store.get())) at += by;
    if (all[at] !== undefined) change(draftOf(all[at]!), {earlier: {draft, pastes, ...earlier, at}, pastes: []});
    else if (by === 1 && earlier) change(earlier.draft, {earlier: undefined, pastes: earlier.pastes});
  };

  // Stopping and leaving
  const stop = () => {
    const queued = queueNow().map(({text}) => text);
    const {draft, picked} = store.get();
    if (queued.length > 0) {
      const back = {picked: [...picked, ...queueNow().flatMap(message => message.mentions)]};
      setQueue([]);
      const text = [...queued, draft.text].filter(Boolean).join('\n\n');
      change({text, at: text.length}, back);
    }
    options.onInterrupt?.();
  };
  const interrupt = () => {
    const {draft, earlier, kept, leaving} = store.get();
    if (busy) stop();
    else if (draft.text) change(emptyDraft, earlier ? backToNow() : {kept: [...kept, wholeText(store.get())]});
    else if (leaving) leave(130);
    else store.patch({leaving: true});
  };
  useEffect(() => {
    if (!state.leaving) return;
    const timer = setTimeout(() => store.patch({leaving: false}), leavingMs).unref();
    return () => clearTimeout(timer);
  }, [state.leaving, store]);

  const mode = modes.find(({id}) => id === (options.mode ?? state.mode)) ?? modes[0];
  const nextMode = () => {
    const now = options.mode ?? store.get().mode ?? modes[0]?.id;
    const next = modes[(modes.findIndex(({id}) => id === now) + 1) % modes.length]!;
    store.patch({mode: next.id});
    options.onModeChange?.(next.id);
  };

  const actions = {
    menuUp: () => point(-1),
    menuDown: () => point(1),
    complete: () => complete(false),
    pick: () => complete(true),
    closeMenu: () => store.patch({closedAt: menuNow()?.start}),
    answer: () => void attention.answer(),
    stop,
    send,
    newLine: () => change(insert(store.get().draft, '\n')),
    up: () => step(-1),
    down: () => step(1),
    nextMode,
    interrupt,
    end: () => leave(0),
  };
  type Action = keyof typeof actions;
  const isEmpty = () => store.get().draft.text === '';
  const hasMenu = () => menuNow() !== undefined;
  const hasItems = () => (menuNow()?.items.length ?? 0) > 0;
  const hasEarlier = state.kept.length + (options.history?.length ?? 0) > 0;
  const bindings: KeyBinding<Action | EditCommand>[] = [
    {keys: ['up', 'ctrl+p'], command: 'menuUp', when: hasItems, description: 'choose'},
    {keys: ['down', 'ctrl+n'], command: 'menuDown', when: hasItems, description: 'choose'},
    {keys: ['tab'], command: 'complete', when: hasItems, description: 'complete'},
    {keys: ['enter'], command: 'pick', when: hasItems, description: menu?.kind === 'mentions' ? 'add' : 'run'},
    {keys: ['esc'], command: 'closeMenu', when: hasMenu, description: 'close'},
    {keys: ['tab'], command: 'answer', when: () => attention.count > 0}, // the waiting card says so itself
    {keys: ['esc'], command: 'stop', when: () => busy, description: hasMenu() ? undefined : 'stop'},
    {keys: ['enter'], command: 'send', description: isEmpty() || hasMenu() ? undefined : busy ? 'send next' : 'send'},
    // Ctrl+J first: it works in every terminal.
    {keys: ['ctrl+j', 'alt+enter', 'shift+enter'], command: 'newLine', help: 'new line'},
    {keys: ['shift+tab'], command: 'nextMode', when: () => modes.length > 1, description: isEmpty() ? 'mode' : undefined, help: 'next mode'},
    {keys: ['up'], command: 'up', help: hasEarlier ? 'earlier messages' : undefined},
    {keys: ['down'], command: 'down', help: hasEarlier ? 'earlier messages' : undefined},
    ...editKeys,
    {keys: ['ctrl+c'], command: 'interrupt', help: busy ? 'stop' : 'leave, press twice'},
    {keys: ['ctrl+d'], command: 'end', when: isEmpty, help: 'leave'},
  ];
  const starts: Hint[] = [
    ...(commands.length > 0 ? [{keys: '/', label: 'commands'}] : []),
    ...(mentions ? [{keys: '@', label: 'files'}] : []),
  ];
  useLayer({
    active: !disabled,
    target,
    bindings,
    run(command) {
      if (command in actions) actions[command as Action]();
      else {
        const {draft} = store.get();
        const next = edit(draft, command as EditCommand);
        change(next, next.text === draft.text ? {} : backToNow());
      }
    },
    type,
    isEmpty,
    extraHints: isEmpty() && !busy && !state.leaving ? starts : [],
  });

  // Cards ask here whether they may take the prompt's place.
  const side = {target, isEmpty, type, interrupt: () => void (busy && stop())};
  const [stable] = useState(() => ({...side}));
  useLayoutEffect(() => {
    Object.assign(stable, side);
    if (value !== undefined && value !== wholeText(store.get())) store.patch({draft: draftOf(value), pastes: [], earlier: undefined});
    attention.check();
  });
  useLayoutEffect(() => attention.setPrompt(stable), [attention, stable]);
  const hidden = useSyncExternalStore(router.subscribe, attention.coversPrompt);

  // Rows
  const maxRows = Math.min(options.maxRows ?? 8, Math.max(1, windowRows - 5));
  const {rows, caret} = layoutDraft(state.draft, width, show);
  const [lastTop, setTop] = useState(0);
  const top = Math.max(0, Math.min(Math.max(lastTop, caret.row - maxRows + 1), caret.row, rows.length - maxRows));
  if (top !== lastTop) setTop(top);
  const inView = rows.slice(top, top + maxRows);

  const first = menu ? Math.max(0, Math.min(menu.at - Math.floor(menuRows / 2), menu.items.length - menuRows)) : 0;
  return {
    hidden,
    empty: state.draft.text === '',
    rows: inView.map(({text}) => text),
    above: top,
    below: rows.length - top - inView.length,
    caret: disabled || hidden || !focused ? undefined : {x: caret.x, y: caret.row - top},
    menu: menu && {
      kind: menu.kind,
      items: menu.items.slice(first, first + menuRows).map((item, i) => ({...item, focused: first + i === menu.at})),
      above: first,
      below: Math.max(0, menu.items.length - first - menuRows),
      loading: menu.loading,
    },
    queue: queueNow(),
    mode,
    leaving: state.leaving,
  };
}
