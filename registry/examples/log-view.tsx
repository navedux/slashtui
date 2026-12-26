// slashtui log-view-demo 0.1.0 https://slashui.dev/docs/log-view
import {useEffect, useState} from 'react';
import {LogView, type LogViewProps, type LogViewLine} from '../ui/log-view.js';

const messages: [LogViewLine['level'], string][] = [
  ['info', 'GET /carts/42 200 in 12 ms'],
  ['info', 'POST /pay 200 in 180 ms'],
  ['debug', 'cache miss for carts:42'],
  ['warn', 'POST /pay is slow: 2.4 s'],
  ['error', 'POST /pay 502: the bank did not answer'],
  ['info', 'worker picked up receipt 9134'],
];
const lineAt = (i: number): LogViewLine => {
  const [level, text] = messages[i % messages.length]!;
  return {time: `12:04:${String(i % 60).padStart(2, '0')}`, level, text};
};

export function LogViewDemo({height = 8, follow = true}: Partial<LogViewProps>) {
  // Your server or a file sends the lines. Here a timer does, up to 24 of them.
  const [lines, setLines] = useState(() => Array.from({length: 8}, (_, i) => lineAt(i)));
  const isOver = lines.length === 24;
  useEffect(() => {
    if (isOver) return;
    const timer = setInterval(() => setLines(now => [...now, lineAt(now.length)]), 400);
    return () => clearInterval(timer);
  }, [isOver]);

  return <LogView lines={lines} height={height} follow={follow} />;
}
