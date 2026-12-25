import {Box, Text} from 'ink';
import {useState} from 'react';
import {expect, test} from 'vitest';
import {useCaret, useKeys} from '../src/index.js';
import {keys, openApp} from '../src/testing/index.js';

function Question() {
  const [open, setOpen] = useState(false);
  useKeys([{keys: ['enter'], command: 'open'}, {keys: ['esc'], command: 'close'}], command => setOpen(command === 'open'));
  const box = useCaret(open ? {x: 2, y: 0} : undefined);
  return (
    <Box flexDirection="column">
      <Text>One</Text>
      <Text>Two</Text>
      {open && <Box ref={box}><Text>{'> '}</Text></Box>}
    </Box>
  );
}

test('a line that opens later has the cursor in it, also when nothing draws after that', async () => {
  const app = await openApp(<Question />);
  await app.press(keys.enter, 200);
  expect(app.cursor()).toMatchObject({x: 2, row: expect.stringMatching(/^> *$/)});
  await app.press(keys.esc, 200, keys.enter, 200);
  expect(app.cursor()).toMatchObject({x: 2, row: expect.stringMatching(/^> *$/)});
  await app.stop();
});
