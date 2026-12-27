# React TUI libraries

Eight ways to build a terminal UI with TypeScript, what each one is good at, and when to pick something other than slashui.

Checked on 27 December 2026, in each project's own README, its code and its npm page. We make slashui, so read that row with this in mind.

## Which one to pick

- **Ink** is the base for most of this list. Use it alone when you want to draw everything yourself.
- **Ink UI** has the usual inputs, and comes from the author of Ink. Pick it for a small tool with a few questions.
- **termcn** has more than 120 components to copy, and 40 themes. It's the only one here with a version of its components for both Ink and OpenTUI.
- **InkUI** also copies its files into your project, and has many components that sum up builds, tests and releases.
- **TermUI** has its own renderer and doesn't use React. Pick it if you want a whole framework, with a router and a dev server.
- **OpenTUI** has its own renderer, written in Zig. Pick it for images, video, 3D and the mouse.
- **slashui** is made for coding agents and tools that ask before they act. Pick it when an answer matters, and when your app also has to work in a log.

## Side by side

| Library | How you get it | Built on | Components | Themes | Newest version |
|---|---|---|---|---|---|
| [Ink](https://github.com/vadimdemedes/ink) | npm | its own renderer, React 19.3 | 6 basic ones | none | 8.0.0, October 2026 |
| [Ink UI](https://github.com/vadimdemedes/ink-ui) | npm | Ink 5 or newer | 13 | one, to extend | 2.0.0, May 2024 |
| [termcn](https://github.com/shadcn-labs/termcn) | copy the code | Ink or OpenTUI | 122 for Ink, 120 for OpenTUI | 40 | no version number, changed in December 2026 |
| [InkUI](https://github.com/kamlesh723/InkUI) | copy the code | Ink 6 | 63 | 2, and a builder | 0.15.0, December 2026 |
| [TermUI](https://github.com/Karanjot786/TermUI) | npm, or copy the code | its own renderer, no React | 120 widgets and 55 components | 25 | 0.3.1, December 2026 |
| [termui on npm](https://github.com/Arindam200/termui) | npm, or copy the code | Ink 5, React 18 | 101 | 8 | 1.5.0, April 2026 |
| [OpenTUI](https://github.com/anomalyco/opentui) | npm | its own renderer, React or Solid | building blocks | none listed | 0.9.19, December 2026 |
| [slashui](https://slashui.dev/) | copy the code | Ink 8, React 19.3 | 55 | 10 | 0.1.1, the first one |

We counted the components of Ink, Ink UI and termcn, and the themes of termcn and TermUI. The other numbers are what the projects say. All eight have the MIT licence.

Mind the names. Ink UI and InkUI are two projects by different people, and so are TermUI and `termui`.

## For AI agents

A coding agent needs more than inputs: a chat, tool calls, an edit to approve.

| Library | What it has for agents |
|---|---|
| termcn | chat, tool calls, tool approval, thinking, token use, diffs, model picker |
| InkUI | message list, message box, streaming text, token counter, diffs |
| TermUI | chat, tool calls, tool approval, streaming text, thinking, token use, diffs |
| termui on npm | chat, tool calls, tool approval, thinking, token use, file changes, model picker |
| slashui | [whole session](https://slashui.dev/docs/agent-turn.md), chat, tool calls, [edit approval](https://slashui.dev/docs/diff-approval.md), [permission prompt](https://slashui.dev/docs/permission-card.md), plan, timeline, agent health, context use, model picker |

Ink and Ink UI leave this to you. OpenTUI has a diff viewer and Markdown, and leaves the rest to you.

## What slashui does differently

- **How it looks is yours, how it works gets updates.** The copied file has the look. Keys, typing and approvals stay in one npm package, so a fix there arrives with `npm update`.
- **Approvals are careful.** A command you mark as high risk starts on No. A key that's still held down from the last question doesn't answer the next one. And when nobody is there, no edit and no command gets a yes.
- **Every component has a second form for logs.** In CI or a pipe it writes plain lines, and a question says which option answers it.

## When not to use slashui

- Your project can't move to Ink 8, React 19.3 and Node 22 yet.
- You need the mouse, images or video. OpenTUI has them.
- You want something that has been out for years. slashui is new. Ink UI has been out since 2023.

Next: [Getting started](https://slashui.dev/docs/start.md), or [what a TUI is](https://slashui.dev/docs/what-is-a-tui.md) in the first place.
