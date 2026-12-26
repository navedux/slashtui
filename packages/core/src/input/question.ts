import {useEffect, useLayoutEffect} from 'react';
import {useLog} from '../app/log.js';
import {useSession} from '../app/session.js';
import {useFocusable, useScope, type Focus} from '../keys/hooks.js';
import {useStore} from '../store.js';

/** What every input takes. So any of them fits a step of a Wizard.
 *  Its functions don't decide the type of the answer, the options do: `onSubmit={setCity}` just works. */
export interface InputOptions<Value> {
  /** What is asked: "Project name". */
  label: string;
  /** The app keeps the value itself. */
  value?: Value;
  /** What it starts with. A log takes this or `value` as the answer, because nobody can type there. */
  defaultValue?: Value;
  onChange?(value: NoInfer<Value>): void;
  /** Enter. After it the input is one row, and the keys go to whatever comes next. */
  onSubmit?(value: NoInfer<Value>): void;
  /** Esc. Without it, Esc goes to what is around it. */
  onCancel?(): void;
  /** Says what's wrong, or nothing. Asked on Enter, and after that on every change. */
  validate?(value: NoInfer<Value>): string | undefined;
  /** The command line option that answers it, like `--name`. Logs name it. */
  flag?: string;
  /** Starts as answered, with `value` or `defaultValue`. For an answer from the command line that should be seen, and not asked. */
  answered?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
}

/** One question: from the first key to the answer. */
export interface Question {
  focused: boolean;
  /** The answer in words. Then the keys are free again. */
  answer: string | undefined;
  /** What's wrong with it. */
  error: string | undefined;
  /** Lines take its place, in a log or for someone who listens. Draw nothing. */
  hidden: boolean;
}

interface Extra<Value> {
  inWords(value: Value): string;
  /** What someone who listens hears instead of the answer, when it's a secret. */
  spoken?: string;
  /** What to choose from, for a log. */
  choices?: string;
  /** What to choose from isn't there yet. */
  loading?: boolean;
}

export function useQuestion<Value>(options: InputOptions<Value>, {inWords, spoken, choices, loading = false}: Extra<Value>) {
  const {label, disabled = false, autoFocus, validate, onSubmit, flag} = options;
  const {logs, write, leave} = useSession();
  const {router} = useScope();
  const given = options.value ?? options.defaultValue;
  const [state, store] = useStore((): {answer?: string; error?: string; wasWrong: boolean} => ({
    answer: options.answered && given !== undefined ? inWords(given) : undefined,
    wasWrong: false,
  }));
  const focus: Focus = useFocusable({disabled: disabled || state.answer !== undefined, autoFocus});

  const take = (value: Value) => {
    store.patch({answer: inWords(value), error: undefined});
    // Now, and not after the next draw: what someone types ahead belongs to the next question.
    router.disable(focus.target, true);
    onSubmit?.(value);
  };
  const isLines = useLog(
    state.answer !== undefined
      ? {to: 'stderr', text: `${label}: ${state.answer}`, spoken: spoken && `${label}: ${spoken}`}
      : logs && !disabled ? choices : undefined,
  );

  // A log can't wait for someone. It takes the answer the app has, or stops and says how to give one.
  useEffect(() => {
    if (!logs || disabled || loading || store.get().answer !== undefined) return;
    const error = given === undefined ? undefined : validate?.(given);
    if (given !== undefined && !error) return take(given);
    write({
      to: 'stderr',
      text: error ? `[error] ${label}: ${error}` : `[waiting] ${label} ${/[.?!:]$/.test(label) ? 'N' : 'n'}eeds an answer. Run this in a terminal${flag ? `, or pass ${flag}` : ''}.`,
    });
    leave(1);
    // Asked once.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [logs, loading]);

  const question: Question = {
    focused: focus.focused,
    answer: state.answer,
    error: state.error,
    hidden: isLines && (logs || state.answer !== undefined || !focus.focused),
  };
  return {
    question,
    target: focus.target,
    isOpen: !disabled && state.answer === undefined,
    submit(value: Value) {
      if (store.get().answer !== undefined) return;
      const error = validate?.(value);
      if (error) store.patch({error, wasWrong: true});
      else take(value);
    },
    /** After a change: a message goes the moment it isn't true any more. */
    changed(value: Value, error?: string) {
      store.patch({error: error ?? (store.get().wasWrong ? validate?.(value) : undefined)});
    },
  };
}

/** Puts a value from the app into the store after every draw, when the app keeps it. */
export function useKept<Value>(value: Value | undefined, now: () => Value, put: (value: Value) => void): void {
  useLayoutEffect(() => {
    if (value !== undefined && JSON.stringify(value) !== JSON.stringify(now())) put(value);
  });
}
