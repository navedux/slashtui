// slashui spinner-demo 0.1.0 https://slashui.dev/docs/spinner
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {Spinner, type SpinnerProps} from '../ui/spinner.js';
import {Text} from '../ui/text.js';

export function SpinnerDemo({label = 'Looking for changes', variant = 'theme'}: Partial<SpinnerProps>) {
  const exit = useExit();
  const [isDone, setIsDone] = useState(false);
  // Your own work goes here.
  useEffect(() => {
    if (isDone) return exit();
    const timer = setTimeout(() => setIsDone(true), 3000);
    return () => clearTimeout(timer);
  }, [exit, isDone]);

  return isDone ? <Text>3 files changed</Text> : <Spinner variant={variant} label={label} />;
}
