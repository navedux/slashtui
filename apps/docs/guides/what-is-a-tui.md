# What is a TUI?

A TUI, short for terminal user interface or text-based user interface, is an app you use inside a terminal window. It draws its menus, lists, forms and charts with letters and symbols, and you work it with the keyboard.

People also say terminal UI. It's the same thing. (TUI is a travel company too. This page is about the other one.)

You may have used one already: `vim` edits files, `htop` shows what your computer is doing, and `lazygit` puts Git behind a few keys. Coding agents, the AI tools that change code for you, brought many people back to the terminal. [Ink lists](https://github.com/vadimdemedes/ink) Claude Code, Gemini CLI and GitHub Copilot CLI among the tools built with it.

## TUI, CLI and GUI

| | CLI | TUI | GUI |
|---|---|---|---|
| Stands for | command line interface | terminal user interface | graphical user interface |
| Where it runs | in a terminal | in a terminal | in its own window or a browser |
| How you use it | type a command, read the answer | move through a screen with keys | point, click and type |
| Works in a script | yes | only if someone planned for it | rarely |
| Works on a far away computer, over SSH | yes | yes | not by itself |
| You have to remember | commands and options | a few keys, often shown on screen | very little |

The line between the first two is thin. One command can be both: it asks you questions when you're there, and takes options when a script runs it.

## The same question, twice

A CLI often prints one line and waits for the right letter. This is Git, asking about a few changed lines that it calls a hunk:

```text
Apply this hunk to src/pay/charge.ts [y,n,q,a,d,s,e,p,?]?
```

A TUI shows the choices, and you move to one:

```text
Edit src/pay/charge.ts?

> Approve
  Reject
  Open in editor
```

You can answer the second one the first time you see it.

## When a TUI is the better choice

- Someone has to choose, compare or approve, and a wrong answer costs something.
- Something runs for a while, and people want to see how far it is.
- Your users live in the terminal already, or work on a server over SSH.

Stay with a plain command when a script is the main user, when there's one short answer, or when people will send the answer straight into another program.

## What usually goes wrong

- **It breaks in a log.** An app that keeps redrawing its screen fills the log of an automated build, often called CI, with noise. It should notice that nobody is watching and write plain lines. [Logs and CI](https://slashui.dev/docs/logs.md) shows how.
- **It breaks in a narrow window.** People split their terminal. Don't count on 80 characters in a row.
- **It says things with colour alone.** Some terminals have no colour, and some people don't see the difference. Put a word or a sign beside it.
- **It leaves the terminal broken.** After a crash the cursor should be back, and typing should work.
- **It takes letters as commands** while someone is typing a sentence. [Keys and focus](https://slashui.dev/docs/keys.md) explains how to avoid that.

## How people build one

Most languages have a library for it: Ratatui for Rust, Bubble Tea for Go, Textual for Python, Ink for JavaScript and TypeScript. Ink lets you write a terminal app with React, so someone who has made a web page knows most of it.

slashui is a set of ready-made terminal UI components for Ink. You copy one into your project and change what you like. [Getting started](https://slashui.dev/docs/start.md) goes from an empty folder to a question on screen, and [React TUI libraries](https://slashui.dev/docs/react-tui-libraries.md) compares it with the others.
