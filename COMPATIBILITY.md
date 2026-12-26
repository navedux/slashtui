# Where it was checked

Each cell is a check in the real program: `PASS`, `FAIL` or `NOT RUN`, with nothing filled in that wasn't done. The automatic tests run on xterm.js, the engine inside VS Code and Cursor. They are not in this table. On a Mac they all pass with Node 22.23 and with Node 26.15.

| Terminal | Long answer | Resizing | Wide characters | Colour levels | Light background | Ctrl+C | Demo |
|---|---|---|---|---|---|---|---|
| Terminal.app 489 | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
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

Terminal.app on macOS 27.3, 26 December 2026, with scripts that resize the window and type, and a look at a picture of each window:

- 20 windows streamed 120 numbered words while they were dragged narrower and wider, at 8 to 16 ms per column, or jumped. No word was missing or there twice, and no frame was left behind.
- 8 windows with an app of nine rows, in a new window and in a full one: dragged narrower, a jump, a jump and back, and a drag that turns around. No row was left behind, what stood above the app stayed, and the app took the whole width again.
- The demo, its finder, the agent at 80 and at 48 columns, and an approval with all colours, 256, 16 and none, on a light background.
- Ctrl+C in the demo, in a card and in the prompt. The shell comes back with its cursor.

Nobody has worked with it for a whole day yet.

## Known limits

- Terminals don't agree on the width of a few emoji. We count two cells for ⚠️ and 👩‍💻. Cursor and VS Code draw them with 1 and 4, Terminal.app with 1 and 5. A frame can be a few cells off on a row that holds one, and a row full of them can stay behind when the window changes.
- An app with frames that take more than half of the window's height leaves its top rows in history when the window gets narrower. It can keep three quarters of the width after that, until it prints something.
- A window that jumps narrower and straight back, faster than a redraw gets there, can lose a few rows above the app. On your own computer that is a few milliseconds. Over a slow connection a drag that turns around can do it too.
- In a window of 7 rows or fewer, a card with four answers under each other loses its title.
- A key that is held down can't answer the next card, unless your keyboard starts to repeat it later than 0.7 seconds after the first one.
- An app that prints for hours grows by about 4 MB for every 10,000 rows.
- When a signal from outside stops an app while its history is open in a pager, the pager stays open.
- The mode for screen readers was never tried with a real screen reader. If you use one, we'd like to know what it says.
- An app that crashes in the middle of a redraw can leave something like `^[[24;80R` at the shell prompt.

To check your own terminal, run `pnpm spike`, drag the window while it writes, then scroll up and look for a number that is there twice or not at all. `node scripts/probe.mjs` writes down how your terminal treats emoji and its cursor.
