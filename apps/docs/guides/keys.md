# Keys and focus

Who gets a key, how to add your own, and why a letter never runs a command while someone types.

## Your own keys

```tsx
import {renderApp, useExit, useHints, useKeys} from '@slashtui/core';
import {useState} from 'react';
import {KeyHints} from './components/slashtui/key-hints.js';
import {Text} from './components/slashtui/text.js';

function App() {
  const exit = useExit();
  const [isPaused, setIsPaused] = useState(false);
  useKeys(
    [
      {keys: ['p'], command: 'pause', description: isPaused ? 'go on' : 'pause'},
      {keys: ['q'], command: 'quit', description: 'quit'},
    ],
    command => (command === 'quit' ? exit() : setIsPaused(!isPaused)),
  );
  return (
    <>
      <Text>{isPaused ? 'Paused' : 'Running'}</Text>
      <KeyHints hints={useHints()} />
    </>
  );
}

renderApp(<App />);
```

A binding with a `description` shows up in the hints and in the help by itself, and goes away when it doesn't work. `help` puts it in the help only. `when` turns one off for now.

Keys are written like `enter`, `esc`, `up`, `pagedown`, `space`, `ctrl+k`, `alt+left` or `shift+tab`. A capital letter is itself: `G`.

Don't use `useInput()` from Ink. It gets every key, also the ones someone types into a field.

## Who gets a key

1. What has the focus: the open question, the list, the prompt.
2. What is around it, and then your own `useKeys()`.
3. Ctrl+C always works. It closes a menu or the help. In the prompt it stops the agent, then clears what's written, and pressed twice it leaves. Everywhere else it leaves at once.

Letters and numbers are only keys where nobody can type. With a text field on screen that someone can reach, `q` is a letter. For a key that has to work there too, take one with Ctrl.

Tab goes to the next field, pane or list, and Shift+Tab goes back. Esc closes the innermost thing first.

## Which one starts

With one part on screen, it has the keys. With more, the first one does. Give another one `autoFocus`, or hold one back with `disabled`.

After Enter an input becomes one quiet row and the keys go to the next one. So questions under each other just work.

## Something on top

```tsx
import {FocusScope, renderApp, useKeys} from '@slashtui/core';
import {useState} from 'react';
import {Box} from './components/slashtui/box.js';
import {Text} from './components/slashtui/text.js';

function App() {
  const [isOpen, setIsOpen] = useState(false);
  useKeys([{keys: ['i'], command: 'info', description: 'info'}], () => setIsOpen(true));
  if (!isOpen) return <Text>Press i</Text>;
  return (
    <FocusScope modal onEscape={() => setIsOpen(false)}>
      <Box border focused title="Info">
        <Text>Nothing under this gets a key.</Text>
      </Box>
    </FocusScope>
  );
}

renderApp(<App />);
```

`modal` keeps every key inside. `pane` is for things next to each other: their keys work only in the one that has the focus. [SplitPane](https://slashui.dev/docs/split-pane.md) uses it for you.

## Questions that need a yes

[PermissionCard](https://slashui.dev/docs/permission-card.md) and [DiffApproval](https://slashui.dev/docs/diff-approval.md) have rules you can't turn off, because the wrong key would do real harm:

- A card waits until someone has stopped typing for half a second, and until the prompt is empty. A row says that it's waiting, and Tab goes to it.
- A key that's held down doesn't answer it.
- With a high risk it starts on No. `y` only moves the pointer, and Enter confirms.

`useDecision()` gives your own cards the same rules.
