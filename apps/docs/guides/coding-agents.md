# Build with a coding agent

Claude Code, Cursor and Codex can pick a part, add it and change it for you. Give yours one of these.

## A prompt to copy

```text
I'm building a terminal app with React and Ink. Read https://slashui.dev/llms.txt, pick the parts that fit, and add each one with `npx shadcn@latest add https://slashui.dev/r/<part>.json`. Read https://slashui.dev/docs/<part>.md before you use it, and use only the props it lists. The copied files are mine to edit.
```

Every page on this site has one for its own part.

## The skill

```sh
npx skills add https://slashui.dev
```

It teaches your agent where to find a part, how to add it, which mistakes to avoid, and how to look at the screen it made. It turns on by itself when you work on a terminal app.

## Your agent's own search

shadcn has an MCP server that searches registries. Tell it about this one with a `components.json` in the project:

```json
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": {"config": "", "css": "", "baseColor": "neutral", "cssVariables": true},
  "aliases": {"components": "@/components", "utils": "@/lib/utils"},
  "registries": {"@slashtui": "https://slashui.dev/r/{name}.json"}
}
```

```sh
npx shadcn@latest mcp init --client claude
```

`cursor` and `codex` work in place of `claude`. The same file gives you short names, so `npx shadcn@latest add @slashtui/select` works, and `--diff` shows what's new in a part you already have.

## What an agent reads here

- [llms.txt](https://slashui.dev/llms.txt): the rules, and every part in one line.
- `https://slashui.dev/docs/<part>.md`: one part, with a whole example, all props with their types, the keys, and what a log gets.
- [llms-full.txt](https://slashui.dev/llms-full.txt): all of it in one file.

Those pages are written from the source of the parts, so they can't list a prop that isn't there.

## Let it check its own work

An agent can't see your terminal. It can open the app in a small one of its own and read the screen as text, which [See what you built](https://slashui.dev/docs/testing.md) explains. Ask for that, and it finds its own cut words and missing rows.
