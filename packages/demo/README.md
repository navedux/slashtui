# slashui

A UI library for the terminal. Ready-made parts for agents, charts and motion: copy the code and change everything.

```sh
npx slashtui
```

slashui is the name, and `slashtui` with a t is the command. It plays every part in your own terminal. Press Enter on one to take the keys yourself.

![An agent asks before it edits a file: its plan, the change with line numbers, and the answers Approve, Reject, Open in editor and Always allow](https://slashui.dev/readme-light.svg)

This package is only the demo. The parts are files you copy into your own project, one command each:

```sh
npx shadcn@latest add https://slashui.dev/r/select.json
```

[slashui.dev](https://slashui.dev) has a page for each part, and [getting started](https://slashui.dev/docs/start) goes from an empty folder to a question on screen.

## Options

```sh
npx slashtui prompt-box
npx slashtui --theme tokyo-night
npx slashtui | cat
```

The first opens one part, the second starts in another theme, and the third prints the names of all of them.

MIT
