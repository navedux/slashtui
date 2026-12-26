// slashtui transcript-demo 0.1.0 https://slashui.dev/docs/transcript
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {Transcript, type TranscriptEntry} from '../ui/transcript.js';

const answer = "Found it. When the network is slow, `charge()` calls itself again and never counts the tries. I'd stop after one retry.";
const earlier: TranscriptEntry[] = [
  {id: '1', kind: 'user', text: 'Why does the payment test fail?'},
  {
    id: '2',
    kind: 'tools',
    calls: [
      {id: 'a', name: 'Read', summary: 'src/pay/charge.ts', status: 'success', durationMs: 9},
      {id: 'b', name: 'Run', summary: 'pnpm test charge', status: 'error', durationMs: 6100, output: '4 of 20 failed. Timed out after 5000 ms.'},
    ],
  },
];

export function TranscriptDemo() {
  const exit = useExit();
  // Your agent sends the words. Here a timer does.
  const [length, setLength] = useState(0);
  const isDone = length >= answer.length;
  useEffect(() => {
    if (isDone) return exit();
    const timer = setTimeout(() => setLength(length + 4), 60);
    return () => clearTimeout(timer);
  }, [exit, isDone, length]);

  return <Transcript entries={[...earlier, {id: '3', kind: 'assistant', text: answer.slice(0, length), status: isDone ? 'done' : 'streaming'}]} />;
}
