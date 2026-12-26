// slashtui confirm 0.1.0 https://slashui.dev/docs/confirm
import {safeText, textWidth, useDecision, useLog, wrapText} from '@slashtui/core';
import {useState} from 'react';
import {Box, useInside} from './box.js';
import {CardFrame, useCardRoom} from './card-frame.js';
import {Choices} from './choices.js';
import {Answered} from './field.js';
import {Text} from './text.js';

export interface ConfirmProps {
  /** A question for a yes or a no: "Deploy to production?" */
  message: string;
  /** Where it starts, and what a log takes as the answer. */
  defaultValue?: boolean;
  /** Something that can't be undone. It starts on "no", and a log never says yes by itself. */
  danger?: boolean;
  /** What yes does, in a word: "Deploy". */
  yes?: string;
  no?: string;
  /** The command line option that answers it. Logs name it. */
  flag?: string;
  /** Starts as answered, with `defaultValue`. */
  answered?: boolean;
  onConfirm(): void;
  onCancel?(): void;
}

/** A yes or a no. */
export function Confirm({message, defaultValue, danger = false, yes = 'Yes', no = 'No', flag, answered = false, onConfirm, onCancel}: ConfirmProps) {
  const [answer, setAnswer] = useState<'yes' | 'no' | undefined>(!answered || defaultValue === undefined ? undefined : defaultValue ? 'yes' : 'no');
  const inside = useInside();
  const room = useCardRoom(1);
  const isLines = useLog(undefined);
  const words = answer && (answer === 'yes' ? yes : no);
  // A log that answers it by itself needs one line. One that can't says the question first.
  const answersItself = defaultValue === false || (defaultValue === true && !danger);
  const decision = useDecision({
    id: message,
    options: [
      {value: 'yes', label: yes, key: 'y'},
      {value: 'no', label: no, key: 'n', cancels: true},
    ],
    risk: danger ? 'high' : 'low',
    start: defaultValue === false ? 'no' : 'yes',
    unattended: defaultValue === undefined ? undefined : defaultValue ? 'yes' : 'no',
    resolved: answer,
    flag,
    log: words ? `${message} ${words}` : answersItself ? undefined : message,
    onDecide(value) {
      setAnswer(value);
      if (value === 'yes') onConfirm();
      else onCancel?.();
    },
  });
  if (words) return isLines ? null : <Answered label={message} value={words} />;
  const asked = safeText(message);
  const fits = !asked.includes('\n') && textWidth(asked) + 2 <= inside;
  return (
    <CardFrame decision={decision} title={fits ? asked : 'Yes or no?'} tone={danger ? 'danger' : 'accent'} framed={room.framed}>
      {!fits && (
        <Box flexDirection="column" marginBottom={room.framed ? 1 : 0}>
          {wrapText(asked, inside).map(({text}, i) => <Text key={i}>{text}</Text>)}
        </Box>
      )}
      <Choices decision={decision} />
    </CardFrame>
  );
}
