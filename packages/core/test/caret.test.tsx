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

test('a cursor above the window is hidden, and every row stays what it is', async () => {
  function Field() {
    return <Box ref={useCaret({x: 1, y: 0})}><Text>field</Text></Box>;
  }
  const app = await openApp(<Box flexDirection="column" flexShrink={0}><Field />{Array.from({length: 40}, (_, i) => <Text key={i}>row {i}</Text>)}</Box>, {size: [80, 12]});
  expect(app.text()).not.toContain('undefined');
  expect(app.rows().slice(-3)).toEqual(['row 37', 'row 38', 'row 39']);
  await app.stop();
});
