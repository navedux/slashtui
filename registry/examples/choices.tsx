// slashtui choices-demo 0.1.0 https://slashui.dev/docs/choices
import {useDecision, useExit} from '@slashtui/core';
import {useState} from 'react';
import {Choices, type ChoicesProps} from '../ui/choices.js';
import {Stack} from '../ui/stack.js';
import {Text} from '../ui/text.js';

type Answer = 'commit' | 'stash' | 'cancel';
const done: Record<Answer, string> = {commit: 'Committed', stash: 'Saved for later', cancel: 'Nothing changed'};

/** A question in two rows, without a frame. */
export function ChoicesDemo({stacked = false}: Partial<ChoicesProps>) {
  const exit = useExit();
  const [answer, setAnswer] = useState<Answer>();
  const decision = useDecision<Answer>({
    id: 'unsaved',
    log: '3 files changed. What should happen to them?',
    flag: '--changes',
    options: [
      {value: 'commit', label: 'Commit'},
      {value: 'stash', label: 'Save for later'},
      {value: 'cancel', label: 'Cancel', cancels: true},
    ],
    resolved: answer,
    onDecide(next) {
      setAnswer(next);
      exit(next === 'cancel' ? 1 : 0);
    },
  });
  if (answer) return <Text tone="muted">{done[answer]}</Text>;
  return decision.visible && <Stack gap={0}><Text bold>3 files changed. What should happen to them?</Text><Choices stacked={stacked} decision={decision} /></Stack>;
}
