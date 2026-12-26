// slashtui progress-demo 0.1.0 https://slashui.dev/docs/progress
import {useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {Progress} from '../ui/progress.js';

export function ProgressDemo() {
  const exit = useExit();
  // Your upload says how far it is. Here a timer does.
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done === 36) return exit();
    const timer = setTimeout(() => setDone(done + 1), 90);
    return () => clearTimeout(timer);
  }, [done, exit]);

  return <Progress label="Uploading 36 files" value={done} max={36} />;
}
