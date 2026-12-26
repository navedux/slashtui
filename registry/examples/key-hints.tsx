// slashtui key-hints-demo 0.1.0 https://slashui.dev/docs/key-hints
import {useExit, useHints, useKeys} from '@slashtui/core';
import {useState} from 'react';
import {KeyHints} from '../ui/key-hints.js';
import {Stack} from '../ui/stack.js';
import {Text} from '../ui/text.js';

export function KeyHintsDemo() {
  const exit = useExit();
  const [isPaused, setIsPaused] = useState(false);
  // Describe a key where it's used, and the hint is always right.
  useKeys(
    [
      {keys: ['space'], command: 'pause', description: isPaused ? 'go on' : 'pause'},
      {keys: ['q'], command: 'quit', description: 'quit'},
    ],
    command => (command === 'quit' ? exit() : setIsPaused(!isPaused)),
  );
  return (
    <Stack>
      <Text>{isPaused ? 'Paused' : 'Watching src for changes'}</Text>
      <KeyHints hints={useHints()} />
    </Stack>
  );
}
