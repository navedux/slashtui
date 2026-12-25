import {useInput} from 'ink';
import {useEffect, useState} from 'react';
import {renderApp, Scrollback} from '../src/index.js';
import {draw, log, Prompt, type Entry, type Look} from '../test/turn.js';

// A long answer, three tools and a prompt, to try in a real terminal: pnpm spike [bar]
// The sentences are numbered, so one that is there twice, or not at all, is easy to see.
const look: Look = process.argv[2] === 'bar' ? 'bar' : 'frame';

const sentences = [
  'The test waits for a reply that never comes.',
  'When the network is slow, charge() calls itself again, and it never counts how often it already tried.',
  'One slow reply is enough 🐢.',
  'So the loop runs until the test times out, which happens about one time in five.',
  'The café example in the docs has the same mistake.',
  'テストは返事を待っています。',
  'I would stop after one retry and say what went wrong.',
  'Nothing else in src/pay calls it, so the change stays small.',
  'It passed 👍.',
  'Twenty runs in a row took a little over six seconds on this machine, and none of them came close to the limit.',
];
const count = 60;
const answer = Array.from({length: count}, (_, i) => {
  const number = String(i + 1).padStart(2, '0');
  const paragraph = i > 0 && i % 6 === 0 ? '\n\n' : i > 0 ? ' ' : '';
  return `${paragraph}(${number}) ${sentences[i % sentences.length]}`;
}).join('');

const tools = [
  {name: 'Read  test/charge.test.ts', end: 200},
  {name: 'Read  src/pay/charge.ts', end: 400},
  {name: 'Run   pnpm test charge', end: 600},
];

function Spike() {
  const [length, setLength] = useState(0);
  const [draft, setDraft] = useState('');
  const done = length >= answer.length;
  useInput((input, key) => {
    if (key.backspace) setDraft(text => text.slice(0, -1));
    else if (!key.ctrl && !key.meta && !key.return) setDraft(text => text + input);
  });
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => setLength(length + 8), 40);
    return () => clearTimeout(timer);
  }, [length, done]);

  const entries: Entry[] = [
    {id: 'tools', kind: 'tools', done: length > 600, calls: tools.map(({name, end}) => ({name, running: length <= end}))},
    {id: 'answer', kind: 'text', text: answer.slice(0, length), done},
  ];
  return (
    <>
      <Scrollback entries={entries} draw={draw} log={log} />
      <Prompt look={look} draft={draft} />
    </>
  );
}

await renderApp(<Spike />).waitUntilExit();
console.log('Back in the shell.');
