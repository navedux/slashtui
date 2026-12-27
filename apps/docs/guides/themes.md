# Themes

One file has every colour, frame and mark. Parts ask for a meaning, like danger, and the theme says what that looks like in this terminal.

## Take one

```sh
npx shadcn@latest add https://slashui.dev/r/theme-slash.json
```

| Theme | What it is |
|---|---|
| `theme-slash` | The one you get without a theme: black, white and greys. Colour only says what something means: done, careful, failed |
| `theme-tokyo-night` | For terminals that already use Tokyo Night |
| `theme-high-contrast` | Only the 16 colours someone chose for their terminal, with bold and inverse |

Each lands in `components/slashui/theme.ts`. Pass it when the app starts:

```tsx
import {renderApp} from '@slashtui/core';
import {Text} from './components/slashui/text.js';
import {theme} from './components/slashui/theme.js';

renderApp(<Text tone="accent">Hello</Text>, {theme});
```

## Make your own

Say only what's different. The rest comes from slash.

```tsx
import {defineTheme} from '@slashtui/core';

export const atlas = defineTheme({
  name: 'atlas',
  border: 'bar',
  dark: {
    //        full colour  256  16 colours       no colour
    accent: ['#F472B6',    211, 'magentaBright', 'bold'],
  },
  light: {
    accent: ['#BE185D',    125, 'magenta',       'bold'],
  },
});
```

Each colour has four values, because terminals differ: all colours, 256, 16, and none. `null` is the terminal's own text colour, which is the safest choice for most text. A wrong colour is an error when the app starts, and not a missing word in someone else's terminal.

Dark and light are both asked for because you don't choose the background. People do. The app asks the terminal which one it has.

## The roles

| Role | For |
|---|---|
| `text`, `muted`, `subtle` | What's read, what's read second, and lines |
| `accent` | What waits for someone. One thing at a time |
| `success`, `warning`, `danger`, `info` | How something went. There's always a mark or a word too |
| `heading`, `code`, `link` | Inside an answer |
| `user` | What the person wrote |
| `keyword`, `string`, `function`, `comment` | Code |
| `addBand`, `removeBand`, `addWord`, `removeWord` | Behind the rows and words of a diff |
| `onBand`, `selectionBand` | Text on those bands, and behind a chosen row |

In a part, write `<Text tone="muted">`. A colour in a part would be wrong in half of all terminals.

## Frames, room and marks

- `border`: `rounded`, `single`, `double`, `bold`, `bar` (one line down the left side) or `none`.
- `density`: `comfortable` or `compact`, for the whole app: `renderApp(app, {theme, density: 'compact'})`. Compact leaves out the empty rows between entries.
- `maxWidth`: text and frames stop at 88 columns in a wide window. Tables and logs use all of it.
- `icons`: every mark, with a plain one for terminals that can't show it: `{success: ['✓', 'v']}`.

## Another theme inside the app

```tsx
import {renderApp, slash, ThemeProvider} from '@slashtui/core';
import {Text} from './components/slashui/text.js';

renderApp(
  <ThemeProvider theme={{...slash, border: 'double'}} density="compact">
    <Text tone="accent">Only what's in here changes</Text>
  </ThemeProvider>,
);
```

That's also how you let people switch while the app runs. `npx slashtui` does it: press t, f and d.
