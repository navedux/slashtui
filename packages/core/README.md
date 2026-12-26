# @slashtui/core

What the parts of [slashtui](https://slashui.dev) do: keys, typing, approvals, history, scrolling, and staying correct while someone drags the window. The parts themselves are files you copy, and they bring this package along:

```sh
npx shadcn@latest add https://slashui.dev/r/select.json
```

So a fix in here reaches you with `npm update`, and the files you changed stay as they are.

## Use it for something of your own

Every part is a thin file around a hook from here. When you want a different look, copy the part and change it. When you want a different thing, use the hook.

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

- [Keys and focus](https://slashui.dev/docs/keys): who gets a key, and how to add your own
- [Logs and CI](https://slashui.dev/docs/logs): what an app does when nobody is there
- [Themes](https://slashui.dev/docs/themes): colours, frames and marks
- [See what you built](https://slashui.dev/docs/testing): `@slashtui/core/testing` opens an app in a small terminal, for tests and for coding agents

You need Node 22, Ink 8 and React 19.3.

MIT
