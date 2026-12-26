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
  /** It has its answer already, from the command line. Every input knows this one. */
  answered: boolean;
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
    /** Asked only when this says yes to the answers so far. */
    when?(answers: Partial<Answers>): boolean;
    validate?(value: NonNullable<Answers[Id]>, answers: Partial<Answers>): string | undefined;
    render(field: StepField<NonNullable<Answers[Id]>>): ReactNode;
  };
}[keyof Answers & string];

export interface StepsOptions<Answers> {
  steps: readonly StepOf<Answers>[];
  /** Answers the app already has, from the command line or a file. They stand there and aren't asked, and someone can go back to them. */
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
  when?(answers: Record<string, unknown>): boolean;
  validate?(value: unknown, answers: Record<string, unknown>): string | undefined;
  render(field: StepField<unknown>): ReactNode;
}
type Known = Record<string, unknown>;

const isNothing = (value: unknown) => value === undefined || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && value.length === 0);

/** Questions one after the other. Going back loses nothing, and the end is a question too, so a held key can't finish it. */
export function useSteps<Answers extends object>({steps, answers = {}, onComplete, onCancel}: StepsOptions<Answers>): Steps {
  const {logs} = useSession();
  const all = steps as unknown as readonly AnyStep[];
  const [given] = useState(answers as Known);
  const [state, store] = useStore(() => ({
    // A log goes through every question, because there the inputs write their answers down.
    done: logs ? [] : all.filter(({id, validate}) => given[id] !== undefined && !validate?.(given[id], given)).map(({id}) => id),
    answers: given,
    drafts: given,
    rounds: {} as Record<string, number>,
    isDone: false,
  }));
  /** An answer can bring a question or take one away, so this is looked at every time. */
  const askedNow = () => all.filter(({when}) => when?.(store.get().answers) !== false);
  /** The first one without an answer. Behind the last one comes the review. */
  const placeNow = () => {
    const asked = askedNow();
    const at = asked.findIndex(({id}) => !store.get().done.includes(id));
    return {asked, at: at === -1 ? asked.length : at};
  };

  const answer = (id: string, value: unknown) => {
    const {done, answers: {[id]: _old, ...others}} = store.get();
    store.patch({done: [...done, id], answers: isNothing(value) ? others : {...others, [id]: value}});
  };
  const back = () => {
    const {asked, at} = placeNow();
    const before = asked[at - 1];
    if (!before) return onCancel?.();
    const {done, rounds} = store.get();
    // Drawn as new, so it's open again.
    store.patch({done: done.filter(id => id !== before.id), rounds: {...rounds, [before.id]: (rounds[before.id] ?? 0) + 1}});
  };
  const fieldOf = ({id, title, flag, optional, validate}: AnyStep, answered: boolean): StepField<unknown> => ({
    label: title,
    flag,
    defaultValue: state.drafts[id] ?? state.answers[id],
    answered,
    validate: value => (!isNothing(value) ? validate?.(value, store.get().answers) : optional ? undefined : 'Needs an answer'),
    onChange: value => store.patch({drafts: {...store.get().drafts, [id]: value}}),
    onSubmit: value => {
      store.patch({drafts: {...store.get().drafts, [id]: value}});
      answer(id, value);
    },
  });

  const {asked, at} = placeNow();
  const current = asked[at];
  const skip = () => {
    const place = placeNow();
    const step = place.asked[place.at];
    if (step?.optional) answer(step.id, undefined);
  };
  const isLeftOut = logs && current?.optional === true && given[current.id] === undefined;
  useEffect(() => {
    if (isLeftOut) skip();
  });

  const bindings: KeyBinding<'skip' | 'back'>[] = [
    ...(current?.optional ? [{keys: ['tab'], command: 'skip', description: 'skip'} as const] : []),
    ...(at > 0 || onCancel ? [{keys: ['esc'], command: 'back', description: at > 0 ? 'back' : 'cancel'} as const] : []),
  ];
  useKeys(bindings, command => (command === 'skip' ? skip() : back()), {active: current !== undefined});

  /** Only what was asked, and what the app had without a question for it. */
  const answersNow = () => {
    const {asked: last} = placeNow();
    return Object.fromEntries(Object.entries(store.get().answers).filter(([id]) => last.some(step => step.id === id) || (id in given && !all.some(step => step.id === id))));
  };
  const review = useDecision<'yes' | 'back'>({
    id: `review ${at}`,
    options: [
      {value: 'yes', label: 'Yes'},
      {value: 'back', label: 'No, go back', cancels: true},
    ],
    unattended: 'yes',
    resolved: current || state.isDone ? 'yes' : undefined,
    onDecide(choice) {
      if (choice === 'back') return back();
      store.patch({isDone: true});
      onComplete(answersNow() as Answers);
    },
  });

  return {
    shown: asked.slice(0, at + 1).map((step, i) => {
      const skipped = i < at ? isNothing(state.answers[step.id]) : isLeftOut;
      return {id: step.id, key: `${step.id} ${state.rounds[step.id] ?? 0}`, title: step.title, skipped, content: skipped ? null : step.render(fieldOf(step, i < at))};
    }),
    at: Math.min(at + 1, asked.length),
    count: asked.length,
    review,
  };
}
