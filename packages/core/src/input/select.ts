import {useWindowRows} from '../app/width.js';
import {useStore} from '../store.js';
import {useList} from './list.js';
import {bestMatches} from './match.js';
import {useKept, useQuestion, type InputOptions, type Question} from './question.js';

export interface Option<Value extends string = string> {
  value: Value;
  label: string;
  /** Beside the label, quieter. */
  hint?: string;
  /** Other words a search finds it by. */
  keywords?: string[];
  disabled?: boolean;
}

interface Listed<Value extends string> {
  options: readonly Option<Value>[];
  /** Rows to show at once, with "3 more" counted in. 7 when nobody says it. A low window shows fewer. */
  visibleCount?: number;
  /** After the last one comes the first. */
  loop?: boolean;
}

export interface SelectOptions<Value extends string> extends InputOptions<Value>, Listed<Value> {
  /** Typing searches. `true` looks at the labels and hints. Or say yourself what matches. */
  filter?: boolean | ((option: Option<Value>, query: string) => boolean);
  /** The options are still on their way. */
  loading?: boolean;
}

export interface Select<Value extends string> extends Question {
  /** The options in view. */
  rows: {option: Option<Value>; focused: boolean; checked: boolean}[];
  /** Options out of view. */
  above: number;
  below: number;
  /** How many there are, or how many match. */
  total: number;
  /** Rows the list takes when nothing is searched for. */
  height: number;
  /** The option under the pointer. */
  current: Option<Value> | undefined;
  /** What someone searches for, and where the cursor is. */
  query: {text: string; x: number} | undefined;
}

const defaultCount = 7;
/** Around a list: its frame, a row under it, the hints, the status row, and the one row a terminal needs. */
const around = 6;

const notThere = (value: string) => `"${value}" is not one of the choices`;
const canBe = <Value extends string>(options: readonly Option<Value>[], value: string) => options.some(option => option.value === value && !option.disabled);
const labelsOf = <Value extends string>(options: readonly Option<Value>[], values: readonly string[]) =>
  values.map(value => options.find(option => option.value === value)?.label ?? value).join(', ');

/** One answer from a list. The pointer is the value, so an app can show what each one would do. */
export function useSelect<Value extends string>(input: SelectOptions<Value>): Select<Value> {
  const {options, value, defaultValue, onChange, onCancel, validate, visibleCount = defaultCount, loop, filter = false, loading = false, label, flag} = input;
  const windowRows = useWindowRows();
  const numbered = options.map((option, i) => `  ${i + 1}. ${option.label}${flag && option.value !== option.label ? ` (${option.value})` : ''}`);
  const {question, target, isOpen, submit, changed} = useQuestion<Value>(
    {...input, validate: next => (canBe(options, next) ? validate?.(next) : notThere(next))},
    {inWords: next => labelsOf(options, [next]), choices: filter || options.length === 0 ? undefined : [label, ...numbered].join('\n'), loading},
  );
  const height = Math.max(3, Math.min(visibleCount, windowRows - around - (filter ? 1 : 0)));
  const list = useList({
    rows: options.map(option => ({id: option.value, disabled: option.disabled, option})),
    at: value,
    start: defaultValue,
    onMove({option}) {
      onChange?.(option.value);
      changed(option.value);
    },
    onPick({option}) {
      if (!loading) submit(option.value);
    },
    onCancel,
    height,
    loop,
    search: filter
      ? (rows, query) =>
          typeof filter === 'function'
            ? rows.filter(({option}) => filter(option, query))
            : bestMatches(rows, query, ({option}) => ({names: [option.label], others: [option.value, option.hint ?? '', ...(option.keywords ?? [])]}))
      : undefined,
    target,
    active: isOpen,
  });
  return {
    ...question,
    ...list,
    rows: list.rows.map(({row: {option}, focused}) => ({option, focused, checked: focused})),
    height: Math.min(height, options.length),
    current: list.current?.option,
  };
}

export interface MultiSelectOptions<Value extends string> extends InputOptions<Value[]>, Listed<Value> {
  min?: number;
  max?: number;
}

export interface MultiSelect<Value extends string> extends Omit<Select<Value>, 'query'> {
  /** How many are marked. */
  count: number;
}

/** Several answers from a list. */
export function useMultiSelect<Value extends string>(input: MultiSelectOptions<Value>): MultiSelect<Value> {
  const {options, value, defaultValue, onChange, onCancel, validate, visibleCount = defaultCount, loop, min = 0, max = Infinity} = input;
  const windowRows = useWindowRows();
  const [ticked, store] = useStore((): readonly Value[] => value ?? defaultValue ?? []);
  useKept(value, () => [...store.get()], next => store.set(next));
  /** In the order of the list, whatever the order they were ticked in. */
  const inOrder = (values: readonly Value[]) => [...options.filter(option => values.includes(option.value)).map(option => option.value), ...values.filter(one => !options.some(option => option.value === one))];

  const {question, target, isOpen, submit, changed} = useQuestion<Value[]>(
    {
      ...input,
      value: value && inOrder(value),
      defaultValue: defaultValue && inOrder(defaultValue),
      validate(next) {
        // One that's off can only be here because the app ticked it, like "Core, always on".
        const unknown = next.find(one => !options.some(option => option.value === one));
        if (unknown) return notThere(unknown);
        if (next.length < min) return `Choose at least ${min}`;
        if (next.length > max) return `At most ${max}`;
        return validate?.(next);
      },
    },
    {inWords: next => labelsOf(options, next) || 'none'},
  );
  /** What has left the list doesn't count, and is back when the list is. */
  const now = () => store.get().filter(one => options.some(option => option.value === one));
  const set = (next: Value[]) => {
    store.set(inOrder(next));
    onChange?.(inOrder(next));
    changed(inOrder(next));
  };
  const height = Math.max(3, Math.min(visibleCount, windowRows - around));
  const list = useList({
    rows: options.map(option => ({id: option.value, disabled: option.disabled, option})),
    height,
    loop,
    more: [
      {keys: ['space'], command: 'tick', description: 'mark'},
      {keys: ['a'], command: 'tickAll', description: 'all'},
    ],
    onMore(command, row) {
      const before = now();
      if (command === 'tickAll') {
        const all = options.filter(({disabled}) => !disabled).map(option => option.value);
        const hasAll = all.every(one => before.includes(one));
        if (!hasAll && all.length > max) changed(before, `At most ${max}`);
        else set(hasAll ? before.filter(one => !all.includes(one)) : [...before, ...all.filter(one => !before.includes(one))]);
      } else if (row && before.includes(row.option.value)) set(before.filter(one => one !== row.option.value));
      else if (before.length >= max) changed(before, `At most ${max}. Take one away first`);
      else if (row) set([...before, row.option.value]);
    },
    onPick: () => submit(now()),
    onCancel,
    target,
    active: isOpen,
  });
  return {
    ...question,
    rows: list.rows.map(({row: {option}, focused}) => ({option, focused, checked: ticked.includes(option.value)})),
    above: list.above,
    below: list.below,
    total: list.total,
    height: Math.min(height, options.length),
    current: list.current?.option,
    count: now().length,
  };
}
