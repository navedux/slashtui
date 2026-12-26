// slashtui streaming-turn-demo 0.1.0 https://slashui.dev/docs/streaming-turn
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {StreamingTurn, type StreamingTurnProps} from '../ui/streaming-turn.js';

const answer = `## What went wrong

When the network is slow, \`charge()\` calls itself again and **never counts the tries**.

- one slow reply can loop
- the test gives up after 5 seconds

\`\`\`ts
// Stop after one retry.
if (!res.ok && tries > 0) return charge(cart, tries - 1);
\`\`\`
`;

export function StreamingTurnDemo({showCaret = true, markdown = true}: Partial<StreamingTurnProps>) {
  const exit = useExit();
  // Your agent sends the words. Here a timer does.
  const [length, setLength] = useState(0);
  const isDone = length >= answer.length;
  useEffect(() => {
    if (isDone) return exit();
    const timer = setTimeout(() => setLength(length + 5), 60);
    return () => clearTimeout(timer);
  }, [exit, isDone, length]);

  return <StreamingTurn markdown={markdown} showCaret={showCaret} role="assistant" content={answer.slice(0, length)} status={isDone ? 'done' : 'streaming'} />;
}
