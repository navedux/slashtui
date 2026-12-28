# Working on slashui

The kit stays small on purpose. A part gets in when it's finished in every width, colour level and log, and not before. So open an issue before you build a new one. Fixes, better words and checks in terminals we don't have are welcome any time.

## Start

You need Node 22 and pnpm 12.

```sh
pnpm install
pnpm demo
```

`pnpm demo select` opens one part. `pnpm example agent` and `pnpm example deploy` are two whole apps.

## Where a change goes

> If a bug in it could garble the terminal, lose what someone typed, or approve something nobody meant to approve, it goes in core. If a designer would want to change it, it goes in the copied file.

| Folder | What it holds |
|---|---|
| `packages/core` | `@slashtui/core`: keys, typing, approvals, history, widths, colours |
| `registry/ui` | The parts people copy |
| `registry/themes` | The themes |
| `registry/blocks` | Whole screens |
| `registry/examples` | One example per part, which is also its demo and its recording |
| `registry/states` | Every state a part can be in, for the tests and the website |
| `packages/demo` | `npx slashtui` |
| `examples` | Two apps that use the parts like a project would |
| `apps/docs` | The guides, and the website's styles and script |
| `films` | Scripts for short films of the demo and the two apps |

[AGENTS.md](AGENTS.md) has the rules for the code. They're the same for people.

## Before you send it

```sh
pnpm verify
```

That builds everything and runs every check. Then look at it yourself, because a test can't see that something is ugly:

- `pnpm shots inputs` puts a group of parts in all their states on one page, and makes a picture of it when `agent-browser` is installed. Add `--width 48`, `--light` or `--color 16`. The groups are the files in `registry/states`.
- `pnpm demo select` in your own terminal. Drag the window while it plays.
- `pnpm site` shows the website. The first time it records every part, which takes half a minute.
- `pnpm film agent` makes a film of the example agent, when `vhs` is installed.

A change in how a part looks changes its pictures in `registry/test`. Look at the difference, then accept it with `pnpm vitest run registry/test/pictures.test.tsx -u`. When the agent screen changes, `pnpm picture` draws the two pictures in the README again. `pnpm share` draws the picture people see when someone shares a link to the site.

## A new part

1. `registry/ui/<name>.tsx`, with an entry in `registry/ui/registry.json` that says what it's for, its keys and what a log gets.
2. `registry/examples/<name>.tsx`, the smallest app that shows what it's for, and what it does by itself in `registry/examples/plays.ts`.
3. Its states in `registry/states`.
4. Its name in `free-forever.json`. What is free once stays free.
5. What people type when they look for one, in `apps/docs/titles.json`. It stands behind the name on its page and in its title.
6. A line in [CHANGELOG.md](CHANGELOG.md).

Its page, its Markdown and its recording are written from those. `pnpm verify` says what's missing.

## Something looks wrong in your terminal

Say which terminal and version, the system, how many columns and rows, and what you did. A picture helps. `node scripts/probe.mjs` takes a minute and writes down how your terminal treats emoji and its cursor, which is usually the reason. [COMPATIBILITY.md](COMPATIBILITY.md) has what we know already.

## A release

Only the owner does this.

1. Raise the version in `packages/core/package.json` or `packages/demo/package.json`, say what changed in [CHANGELOG.md](CHANGELOG.md), put the number on the [comparison page](apps/docs/guides/react-tui-libraries.md), and merge it into `main`.
2. On GitHub, open Actions, then Release, then Run workflow. It runs every check, and sends the versions npm doesn't have yet to npm's waiting area.
3. On npmjs.com, open Staged Packages, look at what's inside, and approve `@slashtui/core` before `slashtui`. Until then nobody can install them.

When it stops halfway, approve what is waiting and run it again. `node scripts/release.mjs` shows what would go, and sends nothing.

The very first version goes from the owner's computer, because npm can only trust a workflow for a package that exists: `npm login`, then `node scripts/release.mjs --send`. After that, each package gets a trusted publisher on npmjs.com, under Settings: GitHub Actions, `navedux`, `slashtui`, `release.yml`, without the permission to publish directly. npm forgets it when no release follows within two days, so set it up on the day of the next one.

## Putting the site online

Only the owner does this too. slashui.dev is plain files on Cloudflare: nothing in this repository runs there, and nobody needs an account to read it or to copy a part. The waitlist at the end of the first page is the one exception: `/api/waitlist` is answered by a small program of its own, and `pnpm site` doesn't have it. [cloudflare.config.ts](cloudflare.config.ts) has the address.

1. `pnpm site` builds it and shows it on your own computer.
2. `npx cf@1 deploy apps/docs/dist --dry-run` says what would go, and sends nothing.
3. `npx cf@1 deploy apps/docs/dist` puts it online. The very first time, `npx cf@1 auth login` comes before it.

When there's a new `@slashtui/core`, it goes to npm first. The parts on the site ask npm for it.

## Licence

MIT. What you send in is under the same licence.
