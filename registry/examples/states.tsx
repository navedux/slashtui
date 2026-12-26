// slashtui states-demo 0.1.0 https://slashui.dev/docs/states
import {useKeys} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {EmptyState, ErrorState, Skeleton} from '../ui/states.js';

export function StatesDemo() {
  const [state, setState] = useState<'loading' | 'failed' | 'empty'>('loading');
  const [tries, setTries] = useState(1);
  // Your request goes here. This one fails the first time.
  useEffect(() => {
    if (state !== 'loading') return;
    const timer = setTimeout(() => setState(tries === 1 ? 'failed' : 'empty'), 1500);
    return () => clearTimeout(timer);
  }, [state, tries]);

  const again = () => {
    setTries(tries + 1);
    setState('loading');
  };
  useKeys([{keys: ['r'], command: 'again', description: 'try again'}], again, {active: state === 'failed'});

  if (state === 'loading') return <Skeleton rows={3} />;
  if (state === 'failed') return <ErrorState title="Couldn't load the services" detail="The network is down. Press r to try again." />;
  return <EmptyState title="No services yet" hint="Start one with atlas new" />;
}
