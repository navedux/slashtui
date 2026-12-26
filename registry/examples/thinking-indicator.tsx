// slashtui thinking-indicator-demo 0.1.0 https://slashui.dev/docs/thinking-indicator
import {useExit, useKeys} from '@slashtui/core';
import {useState} from 'react';
import {ThinkingIndicator, type ThinkingIndicatorProps} from '../ui/thinking-indicator.js';

export function ThinkingIndicatorDemo({label = 'Thinking', variant = 'spinner', hint = 'esc to stop'}: Partial<ThinkingIndicatorProps>) {
  const exit = useExit();
  const [startedAt] = useState(Date.now);
  // PromptBox does this for you, with busy and onInterrupt.
  useKeys([{keys: ['esc'], command: 'stop'}], () => exit());
  return <ThinkingIndicator variant={variant} label={label} startedAt={startedAt} hint={hint} />;
}
