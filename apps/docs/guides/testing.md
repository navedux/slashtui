# See what you built

Open your app in a small terminal inside a script, press keys, and read the screen as text. Good for tests, and for coding agents that can't see your window.

```sh
npm install --save-dev @xterm/headless @xterm/addon-unicode11
```

## Look at it

Keep the app in one file and `renderApp()` in another, so a script can open it without starting it.

```tsx
import {keys, openApp} from '@slashtui/core/testing';
import {Select} from './components/slashui/select.js';

const templates = [
  {value: 'api', label: 'API'},
  {value: 'site', label: 'Website'},
];

const app = await openApp(<Select label="Template" options={templates} />, {size: [80, 24]});
await app.press(keys.down);
const screen = app.text();
await app.stop();

console.log(screen);
process.exit();
```

```sh
npx tsx look.tsx
```

It prints the screen, and under it the rows that are empty:

```text
  Template
    API
  ❯ Website

  ↑↓ choose   ↵ confirm
```

- `app.press()` takes text, `keys.enter`, `keys.ctrl('c')` and numbers. A number waits that many milliseconds.
- `app.resize(48, 24)` makes the window narrower.
- Read the screen before `app.stop()`, and print after it. While an app runs, the console belongs to it.

A key that answers a card has to come 700 milliseconds after the card. Until then it could have been meant for something else: `await app.press(800, keys.enter)`.

## What a log gets

```tsx
import {runAsLog} from '@slashtui/core/testing';
import {ToolCallTree} from './components/slashui/tool-call-tree.js';

const {out, err, code} = await runAsLog(<ToolCallTree calls={[{id: '1', name: 'Read', summary: 'src/pay.ts', status: 'success', durationMs: 12}]} />);

console.log({out, err, code});
process.exit();
```

Or run the real thing and pipe it: `npx tsx app.tsx | cat`.

## What to check

- 80 by 24, 48 by 24, and one very wide window. Is anything cut that matters?
- Without colour: `openApp(app, {color: 'none'})`. Does every state still have a mark or a word?
- On a light background: `{appearance: 'light'}`.
- With plain characters: `{ascii: true}`.
- In a log: is what someone asked for on stdout, and everything else on stderr?
