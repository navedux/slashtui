---
name: slashtui
description: Use when building or changing a terminal interface with React and Ink, such as a coding agent's screen, a CLI that asks questions, a setup wizard, a deploy command or a dashboard. Finished parts for prompts, streamed answers, tool calls, approvals, diffs, selects, wizards, tables, logs and progress, copied into the project with one command each.
---

# Terminal interfaces with slashtui

slashtui has finished parts for terminal apps. The look is copied into the project. What the parts do (keys, typing, approvals, scrollback, resizing) stays in the npm package `@slashtui/core`.

## Find a part and add it

1. Read https://slashui.dev/llms.txt. It has every part in one line. Look there before you write one yourself.
2. Add it: `npx shadcn@latest add https://slashui.dev/r/<part>.json`. Several links in one command work. No `components.json` is needed. The files land in `components/slashtui/`, or in `src/components/slashtui/` when there's a `src` folder.
3. Read `https://slashui.dev/docs/<part>.md`: a whole example, all props with their types, the keys, and what a log gets. Use only those props.

For a coding agent's screen, start from `agent-turn`. For a command that asks things and then works, start from `deploy`. Both are whole screens on a pretend script. Replace the script and keep what it returns.

## Rules

- Start with `renderApp(<App />)` from `@slashtui/core`, never with `render()` from Ink. To show something once and leave, use `await print(<Table … />)`.
- Leave with `useExit()`: `exit()` or `exit(1)`. Never `process.exit()`.
- Don't use `console.log` while the app runs. `useLog()` writes a line.
- Run other programs with `exec` or `spawn`, never with `execSync` or `spawnSync`. While those run, nothing is drawn and no key works.
- Take keys with `useKeys()`, never with Ink's `useInput()`. Then a letter someone types never runs a command.
- Colours are meanings: `<Text tone="danger">`. No colour names or hex values in parts. The theme has them, in `components/slashtui/theme.ts`.
- Take the width from `useWidth()`. Never assume 80 columns.
- Give every question a `flag`. Without a person at the keyboard, that's the option a log names.
- Ask before anything an agent runs or changes, with `PermissionCard` or `DiffApproval`. Set `risk="high"` when it can't be undone. Never answer for the person.
- One thing moves at a time, and one thing has the accent colour: what waits for the person.
- The files in `components/slashtui/` belong to the project, so change how they look there. Leave keys, timers and escape codes out of them. For new behaviour, use a hook from `@slashtui/core`.

The project needs Node 22, Ink 8, React 19.3, `"type": "module"` in package.json, and `"jsx": "react-jsx"` in tsconfig.json.

## Look at what you made

You can't see the terminal, so open the app in a small one and read it:

```sh
npm install --save-dev @xterm/headless @xterm/addon-unicode11
```

```tsx
import {keys, openApp} from '@slashtui/core/testing';
import {App} from './app.js';

const app = await openApp(<App />, {size: [80, 24]});
await app.press(keys.down);
const screen = app.text();
await app.stop();
console.log(screen);
process.exit();
```

Run it with `npx tsx look.tsx`. Do it at 80 and at 48 columns, and look for words that are cut, rows that are missing and frames that don't close. Then run the app with `| cat` and check that stdout has only what someone asked for. Delete the script when you're done.

## More

- [Connect a model](https://slashui.dev/docs/connect.md)
- [Keys and focus](https://slashui.dev/docs/keys.md)
- [Logs and CI](https://slashui.dev/docs/logs.md)
- [Themes](https://slashui.dev/docs/themes.md)
- [Everything in one file](https://slashui.dev/llms-full.txt)
