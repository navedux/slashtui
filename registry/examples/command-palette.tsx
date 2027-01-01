// slashui command-palette-demo 0.1.0 https://slashui.dev/docs/command-palette
import {useExit, type Command} from '@slashtui/core';
import {useState} from 'react';
import {CommandPalette} from '../ui/command-palette.js';
import {Text} from '../ui/text.js';

export function CommandPaletteDemo() {
  const exit = useExit();
  const [note, setNote] = useState('Press ctrl+k');
  // The same list works in PromptBox, behind /
  const commands: Command[] = [
    {id: 'new', label: 'New conversation', run: () => setNote('A new conversation')},
    {id: 'model', label: 'Change the model', hint: 'Atlas 2', run: () => setNote('You use Atlas 2 mini now')},
    {id: 'branch', label: 'Switch branch', hint: 'pay/charge-twice', group: 'Git', run: () => setNote('On main')},
    {id: 'commit', label: 'Commit what changed', hint: '3 files', group: 'Git', run: () => setNote('Committed 3 files')},
    {id: 'tests', label: 'Run the tests', keywords: ['check'], group: 'Checks', run: () => setNote('The tests are running')},
    {id: 'quit', label: 'Quit', run: exit},
  ];
  return (
    <>
      <Text>{note}</Text>
      <Text> </Text>
      <CommandPalette commands={commands} recentIds={['tests']} />
    </>
  );
}
