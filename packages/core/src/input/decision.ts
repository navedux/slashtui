import {useEffect, useLayoutEffect, useState, useSyncExternalStore} from 'react';
import {useLog} from '../app/log.js';
import {useSession} from '../app/session.js';
import type {Card} from '../keys/attention.js';
import {useFocusable, useLayer, useScope} from '../keys/hooks.js';
import type {KeyBinding} from '../keys/router.js';
import {Store} from '../store.js';
import {edit, editKeys, emptyDraft, insert, type Draft, type EditCommand} from './draft.js';
import type {Viewport} from './viewport.js';

export type Risk = 'low' | 'medium' | 'high';

/** The types refuse a shortcut key on a lasting choice. */
export type DecisionOption<V extends string> =
  | {
      value: V;
      label: string;
      /** Works only where nobody can type. */
      key?: string;
      /** This is the "no". Esc picks it. */
      cancels?: boolean;
      /** Opens a line first, for "What should it do instead?" */
      asksWhy?: boolean;
      /** Not an answer, like "Open in editor". The card stays. */
      stays?: boolean;
      lasting?: false;
    }
  | {value: V; label: string; lasting: true; key?: never; cancels?: never; asksWhy?: never; stays?: never};

export interface DecisionInput<V extends string> {
  /** What is being asked. Something new here is a new question. So is another risk, or another choice. */
  id: string;
  options: readonly DecisionOption<V>[];
  /** High starts on "no" and offers nothing lasting. */
  risk?: Risk;
  /** Where the pointer starts. Without it on the first, and with a high risk always on "no". */
  start?: V;
  /** The answer when nobody can give one. A yes is ignored when the risk is high. */
  unattended?: V;
  /** Already answered, so there's nothing to ask. */
  resolved?: V;
  /** The command line option that answers it, like `--yes`. Logs name it. */
  flag?: string;
  /** The question and what it's about, for a log. Once it's answered, with the answer. */
  log?: string;
  /** What Up and Down scroll. */
  view?: Viewport;
  /** For a command: until the last line of `view` was on screen, only "no" works. */
  readAll?: boolean;
  /** The choices are under each other, so Up and Down move between them too. */
  stacked?: boolean;
  onDecide(value: V, why?: string): void;
}

export interface Decision<V extends string> {
  /** Draw nothing while this is false: it's answered, or others come first. */
  visible: boolean;
  /** It has the keys. False means someone is typing, and Tab goes to it. */
  active: boolean;
  /** How many are waiting, this one included. */
  waiting: number;
  options: {option: DecisionOption<V>; focused: boolean; blocked: boolean}[];
  /** What someone writes after picking "no". Undefined while that line is closed. */
  why: Draft | undefined;
}

type Command = 'left' | 'right' | 'up' | 'down' | 'pageUp' | 'pageDown' | 'confirm' | 'no' | 'stop' | EditCommand;

/** One question with a few choices. The rules about who may say yes, and when, are in here and not in the copied files. */
export function useDecision<V extends string>(input: DecisionInput<V>): Decision<V> {
  const {risk = 'low', resolved, readAll = false, view, stacked = false, onDecide} = input;
  const options = risk === 'high' ? input.options.filter(({lasting}) => !lasting) : input.options;
  if (options.length === 0) throw new Error('A question needs an answer that isn\'t lasting.');
  const no = options.find(({cancels}) => cancels);
  const id = JSON.stringify([input.id, risk, options.map(({value, label}) => [value, label])]);
  const start = (risk === 'high' && no ? no : (options.find(({value}) => value === input.start) ?? options[0]!)).value;

  const newQuestion = () => ({id, store: new Store({at: start, writing: false, why: emptyDraft, sawEnd: false})});
  const [question, ask] = useState(newQuestion);
  if (question.id !== id) ask(newQuestion);
  const {store} = question;
  const state = useSyncExternalStore(store.subscribe, store.get);
  const current = () => options.find(({value}) => value === store.get().at) ?? options.find(({value}) => value === start)!;

  const {logs} = useSession();
  const {attention, router} = useScope().region;
  const {target} = useFocusable({disabled: true});
  const [card] = useState((): Card => ({target}));
  const isAsking = resolved === undefined;
  const isFirst = useSyncExternalStore(router.subscribe, () => attention.placeOf(card) === 1);
  const active = useSyncExternalStore(router.subscribe, () => attention.hasKeys(card));
  const waiting = useSyncExternalStore(router.subscribe, () => attention.count);
  const hasField = useSyncExternalStore(router.subscribe, () => attention.hasField);
  useLayoutEffect(() => (isAsking ? attention.attach(card) : undefined), [attention, card, isAsking]);
  useLayoutEffect(() => {
    if (isAsking) attention.renew(card);
  }, [attention, card, id, isAsking]);
  // A screen reader reads the card itself, while there is one.
  useLog(logs || resolved !== undefined ? input.log : undefined);
  useAnswerInLogs(input);

  // Only what is on the open card counts. While it waits in one row, nobody has read anything.
  const isAtEnd = !view || view.below === 0;
  const isRead = !readAll || state.sawEnd || (active && isAtEnd);
  useLayoutEffect(() => {
    if (active && isAtEnd && !store.get().sawEnd) store.patch({sawEnd: true});
  });
  const isBlocked = (option: DecisionOption<V>) => !option.cancels && !isRead;
  const decide = (option: DecisionOption<V>, why?: string) => {
    if (!option.stays) {
      store.patch({at: start, writing: false, why: emptyDraft});
      attention.answered(card);
    }
    onDecide(option.value, why);
  };
  const pick = (option: DecisionOption<V>) => {
    if (isBlocked(option)) return;
    if (!option.asksWhy) return decide(option);
    store.patch({at: option.value, writing: true});
    attention.disarm(); // or a doubled Enter would send the empty line
  };
  const move = (by: 1 | -1) => {
    const next = options[options.indexOf(current()) + by];
    if (next) store.patch({at: next.value});
  };
  const scroll = (by: 1 | -1) => {
    if (!view?.scroll(by) && stacked) move(by);
  };

  const run = (command: Command | `key:${string}`) => {
    const {writing, why} = store.get();
    if (command === 'stop') {
      attention.interrupt();
      if (no) decide(no);
    } else if (writing && command === 'confirm') {
      if (why.text || attention.isArmed) decide(current(), why.text.trim() || undefined);
    } else if (writing && why.text && command === 'no') {
      // Esc never throws away what someone wrote. It's still there when they come back.
      store.patch({writing: false});
      attention.disarm(); // or a doubled Esc would say no
    } else if (!attention.isArmed) {
      // Held down, or meant for what was here before.
    } else if (command === 'no') {
      if (no) decide(no);
    } else if (command === 'confirm') pick(current());
    else if (command === 'left') move(-1);
    else if (command === 'right') move(1);
    else if (command === 'up') scroll(-1);
    else if (command === 'down') scroll(1);
    else if (command === 'pageUp') view?.page(-1);
    else if (command === 'pageDown') view?.page(1);
    else if (command.startsWith('key:')) {
      const option = options.find(({key}) => `key:${key}` === command)!;
      if (risk === 'high' && !option.cancels) store.patch({at: option.value});
      else pick(option);
    }
  };

  const isWriting = () => store.get().writing;
  const isChoosing = () => !isWriting();
  const answer = (options.find(({value}) => value === state.at) ?? no)?.label.toLowerCase();
  const scrolls = view !== undefined && view.above + view.below > 0;
  const vertical = stacked ? 'choose' : scrolls ? 'scroll' : undefined;
  const bindings: KeyBinding[] = [
    {keys: ['left', 'h'], command: 'left', when: isChoosing, description: stacked ? undefined : 'choose'},
    {keys: ['right', 'l'], command: 'right', when: isChoosing, description: stacked ? undefined : 'choose'},
    {keys: ['up', 'k'], command: 'up', when: isChoosing, description: vertical},
    {keys: ['down', 'j'], command: 'down', when: isChoosing, description: vertical},
    {keys: ['pageup'], command: 'pageUp', when: isChoosing, help: scrolls ? 'scroll by page' : undefined},
    {keys: ['pagedown'], command: 'pageDown', when: isChoosing, help: scrolls ? 'scroll by page' : undefined},
    ...options.flatMap(({key, label}) => (key ? [{keys: [key], command: `key:${key}`, when: isChoosing, help: label.toLowerCase()}] : [])),
    ...editKeys.map(binding => ({...binding, when: isWriting})),
    {keys: ['enter'], command: 'confirm', description: !state.writing ? 'confirm' : state.why.text ? `${answer} and send` : answer},
    // On an empty line Enter says it already.
    {keys: ['esc'], command: 'no', description: !state.writing ? no?.label.toLowerCase() : state.why.text ? 'back' : undefined},
    {keys: ['ctrl+c'], command: 'stop', when: () => attention.hasPrompt, help: 'stop'},
  ];
  useLayer({
    active: active && isAsking,
    target,
    bindings,
    run: command => {
      if (isWriting() && editKeys.some(binding => binding.command === command)) {
        store.patch({why: edit(store.get().why, command as EditCommand)});
      } else run(command as Command);
    },
    type: hasField || state.writing ? press => {
      // Letters never answer a card. They go to the line that's open, or to where someone was typing.
      if (isWriting()) store.patch({why: insert(store.get().why, press.text.replaceAll(/\s*[\r\n]\s*/g, ' '))});
      else attention.typed(press);
    } : undefined,
    isEmpty: () => isChoosing() && attention.isDraftEmpty,
  });

  const at = current().value;
  return {
    visible: isFirst && isAsking,
    active,
    waiting,
    options: options.map(option => ({option, focused: option.value === at, blocked: isBlocked(option)})),
    why: state.writing ? state.why : undefined,
  };
}

/** A log can't wait for someone. It takes the answer the app gave, or stops and says how to give one. */
function useAnswerInLogs<V extends string>({id, options, risk, unattended, resolved, flag, onDecide}: DecisionInput<V>): void {
  const {logs, write, leave} = useSession();
  useEffect(() => {
    if (!logs || resolved !== undefined) return;
    const option = options.find(({value}) => value === unattended);
    if (option && (option.cancels || risk !== 'high')) {
      onDecide(option.value);
      return;
    }
    write({to: 'stderr', text: `[waiting] Needs a decision. Run this in a terminal${flag ? `, or pass ${flag}` : ''}.`});
    leave(1);
    // Only a new question asks again.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [id, logs]);
}
