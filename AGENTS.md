# For coding agents working in this repository

slashtui is a kit of finished terminal parts for AI agents and command line tools, built with Ink, React and TypeScript.

## Where code goes

> If a bug in it could garble the terminal, lose what someone typed, or approve something nobody meant to approve, it goes in core. If a designer would want to change it, it goes in the copied file.

- `packages/core` is `@slashtui/core`, installed from npm. It holds behaviour: history, keys, approvals, typing, widths, colour support.
- `registry` holds the files people copy into their own project. They hold the look: layout, characters, colours, words. No key handling, no escape codes, no `<Static>`, no timers and no `process.env` in there.

## Rules

- Run `pnpm verify` before you say something is done. Never skip a test, or loosen one to get past it.
- No em or en dashes in any file. Sentence case. Plain words.
- In tests, stop an app before you start the next one in the same file. Ink patches the console, and a process has only one.
- Tests read the screen of a real terminal emulator (`@slashtui/core/testing`), not the bytes we send to it.
- A new runtime library needs the owner's yes.
- Never publish, push or deploy without the owner's yes.

## Commands

| Command | What it does |
|---|---|
| `pnpm verify` | Everything that can be checked, side by side |
| `pnpm vitest run history` | One subject |
| `pnpm spike` | A long answer, three tools and a prompt, to try in a real terminal |
