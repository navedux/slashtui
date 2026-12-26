# Logs and CI

What your app does when it's piped into a file, runs in CI, or is read out loud.

## It writes lines

When stdout isn't a terminal, when `CI` is set, or when no keyboard can be read, nothing is redrawn. Each part writes plain lines once, when they're final. There's nothing to switch on.

- **stdout** gets what someone asked for: the model's words, a table, facts, a diff.
- **stderr** gets the rest: steps, questions, warnings, messages.

So `atlas deploy > address.txt` puts only the address in the file, and the steps still show.

```text
[ok] Read src/index.ts (12ms)
[error] Run pnpm test (6.1s)
[info] Thinking
[waiting] Template needs an answer. Run this in a terminal, or pass --template.
```

## Questions nobody can answer

A question takes `value` or `defaultValue` as its answer. When there's neither, it says what's missing and leaves with exit code 1. Give every question its `flag`, so that line names the option.

```tsx
import {parseArgs} from 'node:util';
import {renderApp, useExit} from '@slashtui/core';
import {Select} from './components/slashui/select.js';

const {values} = parseArgs({options: {template: {type: 'string'}}});

function App() {
  const exit = useExit();
  return (
    <Select
      label="Template"
      options={[
        {value: 'api', label: 'API'},
        {value: 'site', label: 'Website'},
      ]}
      flag="--template"
      defaultValue={values.template}
      onSubmit={() => exit()}
    />
  );
}

renderApp(<App />);
```

For several questions, [Wizard](https://slashui.dev/docs/wizard.md) takes what the command line said in `answers` and asks only for the rest.

Approvals are stricter. Nothing is allowed because nobody was there. The card writes what it asked and which `flag` answers it, and the app leaves with exit code 1. If you have an option like `--yes`, pass `resolved="once"` and do the work. Leave a high risk out of it.

## Your own lines

```tsx
import {renderApp, useLog} from '@slashtui/core';
import {Text} from './components/slashui/text.js';

function Address({url}: {url: string}) {
  // True in a log, where the line takes the place of drawing.
  if (useLog({to: 'stdout', text: url})) return null;
  return <Text>{`  Live at ${url}`}</Text>;
}

renderApp(<Address url="https://atlas.example.com" />);
```

`useLog('text')` writes to stderr. It writes again when the text changes, so keep numbers that count out of it, or say when they are news: `useLog(text, {high: peak})` writes only at a new high, and `useLog(text, {about: step})` only at a new step. Don't use `console.log` while an app runs.

## Exit codes

| Code | When |
|---|---|
| 0 | `exit()`, or the app had nothing left to do |
| 1 | `exit(1)`, or a question nobody answered |
| 130 | Someone pressed Ctrl+C |

## Settings people have

These work in every app, without a line from you.

| Setting | What it does |
|---|---|
| `NO_COLOR=1` | No colour |
| `FORCE_COLOR=0` to `3` | None, 16, 256 or all colours. A log stays plain |
| `SLASHTUI_THEME=light` or `dark` | When the terminal doesn't say what its background is |
| `SLASHTUI_ASCII=1` | Plain characters only |
| `SLASHTUI_REDUCED_MOTION=1` | Nothing moves |
| `SLASHTUI_SCREEN_READER=1` | Lines to listen to, and only the part that has the keys |
| `PAGER` and `EDITOR` | The programs that open a whole conversation, or an edit |

`--no-color` in the command does the same as `NO_COLOR=1`. `parseArgs()` stops at an option it doesn't know, so add `'no-color': {type: 'boolean'}` to yours.

## Screen readers

With a screen reader every finished thing is a line, once. Only what has the keys is drawn, without frames, and nothing moves. An answer arrives in one piece when it's done, a spinner says its label once, and the status row says nothing.
