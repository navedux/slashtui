# Where it was checked

Each cell is a check by hand in the real program: `PASS`, `FAIL` or `NOT RUN`, with nothing filled in that wasn't done. The automatic tests run on xterm.js, the engine inside VS Code and Cursor. They are not in this table.

| Terminal | Long answer | Resizing | Wide characters | Colour levels | Light background | Ctrl+C | Demo |
|---|---|---|---|---|---|---|---|
| Terminal.app 489 | PASS | PASS | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Cursor | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| VS Code | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| iTerm2 | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Ghostty | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Kitty | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| WezTerm | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Warp | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| Windows Terminal | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| tmux | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |
| SSH | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

Terminal.app, 26 December 2026: 20 windows, each streaming an answer of 330 words while it was dragged narrower and wider at 8, 16 and 33 ms per column, or jumped. Nothing repeated, missing or left behind.

## Known limits

- Terminals don't agree on the width of a few emoji. We count two cells for ⚠️ and 👩‍💻. Cursor and VS Code draw them with 1 and 4, Terminal.app with 1 and 5. A frame can be a few cells off on a row that holds one.
- A live area as tall as the window leaves its top rows in history when the window gets narrower.
- After several drags in a small window with nothing new to print, the live area can stay at three quarters of the width until something prints.
- An app that crashes in the middle of a redraw can leave something like `^[[24;80R` at the shell prompt.

To check your own terminal, run `pnpm spike`, drag the window while it writes, then scroll up and look for a number that is there twice or not at all. `node scripts/probe.mjs` writes down how your terminal treats emoji and its cursor.
