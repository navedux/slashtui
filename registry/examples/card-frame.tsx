// slashtui card-frame-demo 0.1.0 https://slashui.dev/docs/card-frame
import {useDecision, useExit} from '@slashtui/core';
import {useState} from 'react';
import {CardFrame, type CardFrameProps} from '../ui/card-frame.js';
import {Choices} from '../ui/choices.js';
import {Text} from '../ui/text.js';

type Answer = 'again' | 'stop';

/** Your own question. useDecision() has the keys and the rules, and you say what's in the card. */
export function CardFrameDemo({title = '4 of 20 tests failed', tone = 'warning'}: Partial<CardFrameProps>) {
  const exit = useExit();
  const [answer, setAnswer] = useState<Answer>();
  const decision = useDecision<Answer>({
    id: 'the tests failed',
    log: '4 of 20 tests failed. Try again?',
    flag: '--retry',
    options: [
      {value: 'again', label: 'Try again', key: 'y'},
      {value: 'stop', label: 'Stop', key: 'n', cancels: true},
    ],
    resolved: answer,
    onDecide(next) {
      setAnswer(next);
      exit(next === 'stop' ? 1 : 0);
    },
  });
  if (answer) return <Text tone="muted">{answer === 'again' ? 'Trying again' : 'Stopped'}</Text>;
  return (
    <CardFrame decision={decision} title={title} tone={tone}>
      <Text>The bank's test server answered too late.</Text>
      <Text> </Text>
      <Choices decision={decision} />
    </CardFrame>
  );
}
