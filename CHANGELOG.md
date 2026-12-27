# Changelog

Every version, newest first, with one line for each part that changed.

A fix in `@slashtui/core` arrives with `npm update`. The files you copied don't change by themselves: run a part's `add` command again with `--diff` to see what's new in it.

## 0.1.2

27 December 2026. Black and white.

- `slash`, the theme you get without choosing one, has no colour of its own any more. What waits for you was yellow, and is now white on a dark terminal and black on a light one. Green, orange and red still say done, careful and failed.
- To keep the yellow: `defineTheme({name: 'mine', accent: '#FFD21F'})`.
- `theme-slash` is the same change as a file.

## 0.1.1

27 December 2026. The first version of everything (0.1.0 never came out): 55 parts, ten themes, nine guides and the demo.
