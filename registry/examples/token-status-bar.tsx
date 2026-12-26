// slashtui token-status-bar-demo 0.1.0 https://slashui.dev/docs/token-status-bar
import {useHints} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar, type TokenStatusBarProps} from '../ui/token-status-bar.js';

export function TokenStatusBarDemo({model = 'atlas-2'}: Partial<TokenStatusBarProps>) {
  const [startedAt, setStartedAt] = useState<number>();
  const [used, setUsed] = useState(36_200);
  const isWorking = startedAt !== undefined;
  // Your agent says when it's done. Here a timer does.
  useEffect(() => {
    if (!isWorking) return;
    const timer = setTimeout(() => {
      setUsed(now => now + 4800);
      setStartedAt(undefined);
    }, 3000);
    return () => clearTimeout(timer);
  }, [isWorking]);

  return (
    <>
      <PromptBox
        commands={[{id: 'compact', label: 'Compact', hint: 'Make room in the context'}]}
        busy={isWorking}
        onSubmit={() => setStartedAt(Date.now())}
        onInterrupt={() => setStartedAt(undefined)}
      />
      <TokenStatusBar
        hints={useHints()} // the keys that work right now
        status={isWorking ? 'working' : 'idle'}
        startedAt={startedAt}
        model={model}
        contextUsed={used}
        contextLimit={200_000}
        costUsd={0.42}
      />
    </>
  );
}
