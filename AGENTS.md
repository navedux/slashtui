# For coding agents working in this repository

slashtui is a kit of finished terminal parts for AI agents and command line tools, built with Ink, React and TypeScript. To use it in a project, read https://slashui.dev/llms.txt. This file is for changing it.

## Where code goes

> If a bug in it could garble the terminal, lose what someone typed, or approve something nobody meant to approve, it goes in core. If a designer would want to change it, it goes in the copied file.

- `packages/core` is `@slashtui/core`, installed from npm. It holds behaviour: history, keys, approvals, typing, widths, colour support.
- `registry` holds the files people copy into their own project. They hold the look: layout, characters, colours, words.
- [CONTRIBUTING.md](CONTRIBUTING.md) lists every folder and the steps for a new part.

## Rules for a copied file

`registry/test/rules.test.ts` checks most of these.

- No key handling, no escape codes, no `<Static>`, no timers and no `process.` in there. A hook from core does that.
- Only `box.tsx` and `text.tsx` import Ink.
- Colours are meanings: `<Text tone="danger">`. No colour names and no hex values outside `registry/themes`.
- At most 180 lines. The first line says what it is, its version and its page.
- Every exported component has a one-line `/** comment */` right above it, and every prop that isn't obvious has one too. The pages are written from them.
- One thing has the accent colour: what waits for the person. One thing moves at a time.
- It says something useful in a log, with `useLog()`.

## Rules for all of it

- Run `pnpm verify` before you say something is done. Never skip a test, or loosen one to get past it.
- No em or en dashes in any file. Sentence case. Plain words.
- State that keys change lives in a `Store`, because several keys can arrive before React draws again.
- Tests read the screen of a real terminal emulator (`@slashtui/core/testing`), not the bytes we send to it.
- In tests, stop an app before you start the next one in the same file. Ink patches the console, and a process has only one.
- A new runtime library needs the owner's yes.
- Never publish, push or deploy without the owner's yes.

## Commands

| Command | What it does |
|---|---|
| `pnpm verify` | Everything that can be checked, side by side |
| `pnpm vitest run history` | One subject |
| `pnpm demo select` | One part, or without a name all of them |
| `pnpm shots inputs` | A group of parts in every state, on one page and as a picture |
| `pnpm example agent "why does it fail?" --yes` | The example agent, also without a person |
| `pnpm example deploy --env staging` | The example deploy command |
| `pnpm site` | Builds the website and shows it on this computer |
| `pnpm clips select` | Records a part for the website |
| `pnpm picture` | Draws the pictures in the README again |
| `pnpm film demo` | Makes a film of the demo, when `vhs` is installed |
| `pnpm registry` | Writes what `shadcn add` and coding agents read |
| `pnpm test:install` | Installs every part into an empty project. Needs the internet |
| `pnpm test:locked` | The same from a registry behind a key |
| `pnpm spike` | A long answer, three tools and a prompt, to try in a real terminal |
