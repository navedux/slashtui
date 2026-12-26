# Getting started

From an empty folder to a question on screen.

## See the parts first

```sh
npx slashtui
```

Every part plays by itself. Enter gives it the window and your keys. `npx slashtui select` opens one of them right in your terminal, and `npx slashtui | cat` prints all of their names.

## What you need

- Node 22 or newer.
- Ink 8 and React 19.3. Adding a part installs both. A project on an older Ink has to move to Ink 8 first.
- ES modules, so `"type": "module"` in package.json.
- `"jsx": "react-jsx"` in tsconfig.json.

A new project:

```sh
mkdir atlas && cd atlas
npm init -y && npm pkg set type=module
npm install --save-dev typescript @types/node
```

And in tsconfig.json:

```json
{
  "compilerOptions": {
    "target": "es2023",
    "module": "nodenext",
    "jsx": "react-jsx",
    "types": ["node"],
    "strict": true,
    "skipLibCheck": true
  }
}
```

## Add a part

```sh
npx shadcn@latest add https://slashui.dev/r/select.json
```

This copies `select.tsx` and the parts it's made of into `components/slashtui/`, or `src/components/slashtui/` when there's a `src` folder. It also installs `@slashtui/core`, Ink and React. You don't need a `components.json`, and nothing on this site needs an account.

## Use it

```tsx
import {renderApp, useExit} from '@slashtui/core';
import {useState} from 'react';
import {Select} from './components/slashtui/select.js';
import {Text} from './components/slashtui/text.js';

const templates = [
  {value: 'api', label: 'API', hint: 'Routes, a database and tests'},
  {value: 'site', label: 'Website', hint: 'Pages, images and a blog'},
];

function App() {
  const exit = useExit();
  const [template, setTemplate] = useState('');
  return (
    <>
      <Select
        label="Template"
        options={templates}
        flag="--template"
        onSubmit={value => {
          setTemplate(value);
          exit();
        }}
      />
      {template && <Text tone="muted">{`  Next: npm run ${template}`}</Text>}
    </>
  );
}

renderApp(<App />);
```

```sh
npx tsx app.tsx
```

## Three ways to start

| Write | For |
|---|---|
| `renderApp(<App />)` | An app that stays until someone leaves. It draws under what's already in the terminal, and what's finished stays in the scrollback. |
| `await print(<Table … />)` | Something that shows once and leaves, like `git status`. It can be longer than the window. |
| `renderApp(<App />, {fullScreen: true})` | An app that takes the whole window and gives it back. Build it with [AppShell](https://slashui.dev/docs/app-shell.md). |

Leave with `useExit()`. `exit()` means it worked, and `exit(1)` means it didn't. `process.exit()` would lose the last thing the app said.

## What's yours, and what stays in the package

The files in `components/slashtui/` are the look: layout, words, marks, colours. They're yours. Change them like any other file in your project.

`@slashtui/core` is what they do: keys, typing, approvals, scrolling, and staying correct while someone drags the window. A fix there comes with `npm update`, and your files don't change.

To see what's new in a part you've copied, run its `add` command again with `--diff`. That one needs a `components.json`, which [Build with a coding agent](https://slashui.dev/docs/coding-agents.md) has in full.

## Next

- [Connect your agent](https://slashui.dev/docs/connect.md): from a model's stream to a screen.
- [Logs and CI](https://slashui.dev/docs/logs.md): what your app does when nobody is there.
- [Themes](https://slashui.dev/docs/themes.md): your colours, in every terminal.
