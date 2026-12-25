import {Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useEditor} from '../src/app/editor.js';
import {useKeys} from '../src/keys/hooks.js';
import {open, wait} from './app.js';

function App() {
  const edit = useEditor();
  const [text, setText] = useState('one\n');
  const [state, setState] = useState('ready');
  useKeys([{keys: ['e'], command: 'edit'}], () => {
    setState('open');
    void edit(text, 'src/pay/charge.ts').then(
      next => {
        setState(next === undefined ? 'unchanged' : 'changed');
        if (next !== undefined) setText(next);
      },
      (error: Error) => setState(error.message),
    );
  });
  return <Text>{`${state}: ${JSON.stringify(text)}`}</Text>;
}

async function pressEdit(editor: string) {
  const app = await open(<App />, {env: {EDITOR: editor}});
  await app.press('e');
  for (let i = 0; i < 60 && app.rows().join().startsWith('open'); i++) await wait(50);
  await app.press(100);
  const rows = app.rows();
  await app.stop();
  return rows.join();
}

describe("someone's own editor", () => {
  test('gets the text in a file with the same name, and what is saved comes back', async () => {
    // Writes the file's name into the file, so both show.
    expect(await pressEdit(`node -e "require('fs').appendFileSync(process.argv[1], require('path').basename(process.argv[1]))"`)).toBe(
      'changed: "one\\ncharge.ts"',
    );
  });

  test('closing it without a change changes nothing', async () => {
    expect(await pressEdit('true')).toBe('unchanged: "one\\n"');
  });

  test('an editor that is not there says so', async () => {
    expect(await pressEdit('no-such-editor')).toBe(`Couldn't open no-such-editor. Set EDITOR to the one you use.: "one\\n"`);
  });
});
