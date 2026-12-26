// slashtui prompt-box-demo 0.1.0 https://slashui.dev/docs/prompt-box
import {useExit, type Command} from '@slashtui/core';
import {useState} from 'react';
import {PromptBox, type PromptBoxProps} from '../ui/prompt-box.js';
import {Transcript, type TranscriptEntry} from '../ui/transcript.js';

const files = ['src/pay/charge.ts', 'src/pay/refund.ts', 'test/charge.test.ts'];
const findFiles = (query: string) => files.filter(file => file.includes(query)).map(file => ({id: file, label: file}));

export function PromptBoxDemo({placeholder = 'Ask for a change, or type / for commands'}: Partial<PromptBoxProps>) {
  const exit = useExit();
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const add = (kind: 'user' | 'note', text: string) => setEntries(now => [...now, {id: String(now.length), kind, text}]);
  const commands: Command[] = [
    {id: 'review', label: 'Review', hint: 'Check the changes before you commit', run: () => add('note', 'Nothing to review yet')},
    {id: 'model', label: 'Model', hint: 'Choose another model', run: () => add('note', 'You use atlas-2')},
    {id: 'quit', label: 'Quit', hint: 'Leave', run: exit},
  ];
  return (
    <>
      <Transcript entries={entries} />
      <PromptBox
        placeholder={placeholder}
        commands={commands}
        mentions={findFiles}
        onSubmit={({text}) => add('user', text)} // send it to your agent here
      />
    </>
  );
}
