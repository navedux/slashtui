import {useLayer} from '../keys/hooks.js';
import type {KeyBinding} from '../keys/router.js';
import {useStore} from '../store.js';
import {draftOf, edit, editKeys, insert, moveRow, plainInput, replaceText, useDraftRows, type Draft, type EditCommand} from './draft.js';
import {useKept, useQuestion, type InputOptions, type Question} from './question.js';

export interface TextEntryOptions extends InputOptions<string> {
  /** Cells for the text itself. */
  width: number;
  /** Shown for every character, or `""` for nothing. Then the text itself never reaches the screen or a log. */
  mask?: string;
  /** Ctrl+R shows what's behind the mask, and hides it again. */
  revealToggle?: boolean;
  /** Ctrl+J starts a new line. */
  multiline?: boolean;
  /** More rows than this scroll. 3 when nobody says it, or 8 with `multiline`. */
  maxRows?: number;
}

export interface TextEntry extends Question {
  empty: boolean;
  rows: string[];
  /** Rows out of view. */
  above: number;
  below: number;
  /** Inside `rows`. */
  caret: {x: number; y: number} | undefined;
}

/** Always as long as this, so nobody learns how long it is. */
const hiddenText = '********';

type Command = EditCommand | 'submit' | 'cancel' | 'newLine' | 'up' | 'down' | 'reveal';

/** One value that someone types. */
export function useTextEntry(options: TextEntryOptions): TextEntry {
  const {width, value, defaultValue = '', onChange, onCancel, mask, revealToggle = false, multiline = false, maxRows = multiline ? 8 : 3} = options;
  const clean = (text: string) => (multiline ? plainInput(text) : plainInput(text).replaceAll(/\s*\n\s*/g, ' '));
  const isSecret = mask !== undefined;
  const {question, target, isOpen, submit, changed} = useQuestion(options, {inWords: text => (isSecret ? hiddenText : clean(text)), spoken: isSecret ? 'hidden' : undefined});
  const [state, store] = useStore((): {draft: Draft; goal?: number; revealed: boolean} => ({draft: draftOf(clean(value ?? defaultValue)), revealed: false}));
  const show = isSecret && !state.revealed ? () => mask : undefined;

  const change = (draft: Draft) => {
    const before = store.get().draft.text;
    store.patch({draft, goal: undefined});
    if (draft.text === before) return;
    onChange?.(draft.text);
    changed(draft.text);
  };
  useKept(value === undefined ? undefined : clean(value), () => store.get().draft.text, text => store.patch({draft: replaceText(store.get().draft, text)}));

  const move = (by: 1 | -1) => {
    const {draft, goal} = store.get();
    const moved = moveRow(draft, by, width, goal, show);
    if (moved) store.patch(moved);
  };
  const run = (command: Command) => {
    const {draft, revealed} = store.get();
    if (command === 'submit') submit(draft.text);
    else if (command === 'cancel') onCancel?.();
    else if (command === 'newLine') change(insert(draft, '\n'));
    else if (command === 'up') move(-1);
    else if (command === 'down') move(1);
    else if (command === 'reveal') store.patch({revealed: !revealed});
    else change(edit(draft, command));
  };
  const bindings: KeyBinding<Command>[] = [
    {keys: ['enter'], command: 'submit', description: 'confirm'},
    ...(multiline ? [{keys: ['ctrl+j', 'alt+enter', 'shift+enter'], command: 'newLine', description: 'new line'} as const] : []),
    ...(isSecret && revealToggle ? [{keys: ['ctrl+r'], command: 'reveal', description: state.revealed ? 'hide' : 'show'} as const] : []),
    ...(onCancel ? [{keys: ['esc'], command: 'cancel', description: 'cancel'} as const] : []),
    {keys: ['up'], command: 'up'},
    {keys: ['down'], command: 'down'},
    ...editKeys,
  ];
  useLayer({
    active: isOpen,
    target,
    bindings,
    run: command => run(command as Command),
    type: ({text}) => change(insert(store.get().draft, clean(text))),
    isEmpty: () => store.get().draft.text === '',
  });

  const {rows, above, below, caret} = useDraftRows(state.draft, width, maxRows, show);
  return {...question, empty: state.draft.text === '', rows, above, below, caret: question.focused ? caret : undefined};
}
