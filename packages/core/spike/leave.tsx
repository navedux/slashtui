import {Text, useInput} from 'ink';
import {useEffect, useState} from 'react';
import {useSession} from '../src/app/session.js';
import {renderApp, useExit} from '../src/index.js';

// Every way of leaving, to run in a real terminal session: node dist/spike/leave.js normal|crash|wait|SIGINT|SIGTERM|SIGHUP
const how = process.argv[2] ?? 'normal';
const afterMs = 300;

function App() {
  const exit = useExit();
  const {appearance} = useSession();
  const [typed, setTyped] = useState('');
  useInput((input, key) => {
    if (!key.ctrl) setTyped(text => text + input);
  });
  useEffect(() => {
    if (how === 'wait') return;
    const timer = setTimeout(() => {
      if (how === 'crash') throw new Error('it broke');
      if (how === 'normal') exit();
      else process.kill(process.pid, how);
    }, afterMs);
    return () => clearTimeout(timer);
  }, [exit]);
  return (
    <Text>
      appearance={appearance} typed=[{typed}]
    </Text>
  );
}

await renderApp(<App />).waitUntilExit();
