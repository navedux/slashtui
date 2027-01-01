# Build with a coding agent

Claude Code, Cursor and Codex can pick a part, add it and change it for you. Every page here is also text that they can read.

## One line to paste

```text
Read https://slashui.dev/llms.txt and build this app's terminal UI with it.
```

That file has the rules, and every part in one line. To add one part, take the line on the page of that part: pick "your agent" above the command.

## A command that teaches it for good

```sh
npx skills add https://slashui.dev
```

It adds a skill to your project: where to find a part, how to add it, which mistakes to avoid, and how to look at the screen it made. Your agent uses it by itself when you work on a terminal app. In Claude Code you can also call it with `/slashui`.

## Its own search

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

Then start it. `cursor` and `codex` work in place of `claude`.

```sh
npx shadcn@latest mcp init --client claude
```

The same file gives you short names, so `npx shadcn@latest add @slashtui/select` works, and `--diff` shows what's new in a part you already have.

## What it reads

Put `.md` behind the address of any page, and you get that page as text: `https://slashui.dev/docs/select.md`.

- [llms.txt](https://slashui.dev/llms.txt): the rules, and every part in one line.
- `https://slashui.dev/docs/<part>.md`: one part, with a whole example, all props with their types, the keys, and what a log gets.
- [llms-full.txt](https://slashui.dev/llms-full.txt): all of it in one file.
- [r/registry.json](https://slashui.dev/r/registry.json): the same list for the shadcn command and its MCP server.

Those pages are written from the source of the parts, so they can't list a prop that isn't there.

## It checks its own work

An agent can't see your terminal. It can open the app in a small one of its own and read the screen as text, which [See what you built](https://slashui.dev/docs/testing.md) explains. Ask for that, and it finds its own cut words and missing rows.
