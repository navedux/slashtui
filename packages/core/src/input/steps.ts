import {useEffect, useState, type ReactNode} from 'react';
import {useSession} from '../app/session.js';
import {useKeys} from '../keys/hooks.js';
import type {KeyBinding} from '../keys/router.js';
import {useStore} from '../store.js';
import {useDecision, type Decision} from './decision.js';

/** What a step hands to its input: `render: field => <TextInput {...field} />`. */
export interface StepField<Value> {
  label: string;
  flag?: string;
  /** What was answered or typed here before. */
  defaultValue: Value | undefined;
  validate(value: Value): string | undefined;
  onChange(value: Value): void;
  onSubmit(value: Value): void;
}

/** One question. Its `id` is the name of the answer. */
export type StepOf<Answers> = {
  [Id in keyof Answers & string]-?: {
    id: Id;
    title: string;
    /** Can be left out, with Tab or with nothing in it. */
    optional?: boolean;
    /** The command line option that answers it. Logs name it. */
    flag?: string;
    validate?(value: NonNullable<Answers[Id]>, answers: Partial<Answers>): string | undefined;
    render(field: StepField<NonNullable<Answers[Id]>>): ReactNode;
  };
}[keyof Answers & string];

export interface StepsOptions<Answers> {
  steps: readonly StepOf<Answers>[];
  /** Answers the app already has, from the command line or a file. They aren't asked again. */
  answers?: Partial<Answers>;
  onComplete(answers: Answers): void;
  /** Esc on the first question. */
  onCancel?(): void;
}

export interface Steps {
  /** What to draw, in order: the answered questions, and the one that's open. */
  shown: {id: string; key: string; title: string; skipped: boolean; content: ReactNode}[];
  /** "Step 2 of 4". */
  at: number;
  count: number;
  /** Everything is answered: is it right? */
  review: Decision<'yes' | 'back'>;
}

/** The parts of a step that don't depend on what its answer is. */
interface AnyStep {
  id: string;
  title: string;
  optional?: boolean;
  flag?: string;
  validate?(value: unknown, answers: Record<string, unknown>): string | undefined;
  render(field: StepField<unknown>): ReactNode;
}
type Known = Record<string, unknown>;

const isNothing = (value: unknown) => value === undefined || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && value.length === 0);

/** Questions one after the other. Going back loses nothing, and the end is a question too, so a held key can't finish it. */
export function useSteps<Answers extends object>({steps, answers = {}, onComplete, onCancel}: StepsOptions<Answers>): Steps {
  const {logs} = useSession();
  const all = steps as unknown as readonly AnyStep[];
  const given = answers as Known;
  // A log prints every answer, so there every step is drawn. In a terminal the person just typed them.
  const [asked] = useState(() => all.filter(({id, validate}) => logs || given[id] === undefined || validate?.(given[id], given)).map(({id}) => id));
  const [state, store] = useStore(() => ({at: 0, answers: given, drafts: given, rounds: {} as Record<string, number>, isDone: false}));
  const stepAt = (at: number) => all.find(({id}) => id === asked[at]);

  const answer = (id: string, value: unknown) => {
    const {[id]: _old, ...others} = store.get().answers;
    store.patch({at: asked.indexOf(id) + 1, answers: isNothing(value) ? others : {...others, [id]: value}});
  };
  const back = () => {
    const {at, rounds} = store.get();
    const before = stepAt(at - 1);
    // Drawn as new, so it's open again.
    if (before) store.patch({at: at - 1, rounds: {...rounds, [before.id]: (rounds[before.id] ?? 0) + 1}});
    else onCancel?.();
  };
  const fieldOf = ({id, title, flag, optional, validate}: AnyStep): StepField<unknown> => ({
    label: title,
    flag,
    defaultValue: state.drafts[id] ?? state.answers[id],
    validate: value => (!isNothing(value) ? validate?.(value, store.get().answers) : optional ? undefined : 'Needs an answer'),
    onChange: value => store.patch({drafts: {...store.get().drafts, [id]: value}}),
    onSubmit: value => {
      store.patch({drafts: {...store.get().drafts, [id]: value}});
      answer(id, value);
    },
  });

  const current = stepAt(state.at);
  const skip = () => {
    const step = stepAt(store.get().at);
    if (!step?.optional) return;
    const {[step.id]: _draft, ...drafts} = store.get().drafts;
    store.patch({drafts});
    answer(step.id, undefined);
  };
  const isLeftOut = logs && current?.optional === true && given[current.id] === undefined;
  useEffect(() => {
    if (isLeftOut) skip();
  });

  const bindings: KeyBinding<'skip' | 'back'>[] = [
    ...(current?.optional ? [{keys: ['tab'], command: 'skip', description: 'skip'} as const] : []),
    ...(state.at > 0 || onCancel ? [{keys: ['esc'], command: 'back', description: state.at > 0 ? 'back' : 'cancel'} as const] : []),
  ];
  useKeys(bindings, command => (command === 'skip' ? skip() : back()), {active: current !== undefined});

  const review = useDecision<'yes' | 'back'>({
    id: `review ${state.at}`,
    options: [
      {value: 'yes', label: 'Yes'},
      {value: 'back', label: 'No, go back', cancels: true},
    ],
    unattended: 'yes',
    resolved: current || state.isDone ? 'yes' : undefined,
    onDecide(choice) {
      if (choice === 'back') return back();
      store.patch({isDone: true});
      onComplete(store.get().answers as Answers);
    },
  });

  return {
    shown: asked.slice(0, state.at + 1).flatMap((id, i) => {
      const step = all.find(one => one.id === id);
      if (!step) return [];
      const skipped = i < state.at ? isNothing(state.answers[id]) : isLeftOut;
      return [{id, key: `${id} ${state.rounds[id] ?? 0}`, title: step.title, skipped, content: skipped ? null : step.render(fieldOf(step))}];
    }),
    at: Math.min(state.at + 1, asked.length),
    count: asked.length,
    review,
  };
}
