# slashui

A UI library for the terminal. Ready-made parts for agents, charts and motion: copy the code and change everything.

```sh
npx slashtui
```

That plays every part in your own terminal. The command is `slashtui`, with a t. Press Enter on one to take the keys yourself.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="apps/docs/site/readme-dark.svg">
  <img src="apps/docs/site/readme-light.svg" width="680" alt="An agent asks before it edits a file. Above is its plan, then the change with line numbers, and the answers Approve, Reject, Open in editor and Always allow.">
</picture>

slashui is built with Ink, React and TypeScript, for coding agents and command line tools. One command copies a part into your project, and the file is yours to change. It's free, and you don't need an account.

## Add a part

```sh
npx shadcn@latest add https://slashui.dev/r/select.json
```

```tsx
import {renderApp, useExit} from '@slashtui/core';
import {Select} from './components/slashui/select.js';

const templates = [
  {value: 'api', label: 'API', hint: 'Routes, a database and tests'},
  {value: 'site', label: 'Website', hint: 'Pages, images and a blog'},
];

function App() {
  const exit = useExit();
  return <Select label="Template" options={templates} flag="--template" onSubmit={() => exit()} />;
}

renderApp(<App />);
```

```sh
npx tsx app.tsx
```

You need Node 22, `"type": "module"` in package.json and `"jsx": "react-jsx"` in tsconfig.json. The command brings Ink 8 and React 19.3. [Getting started](https://slashui.dev/docs/start) goes from an empty folder to a question on screen.

## 55 parts

| For | Parts |
|---|---|
| Whole screens | [AgentTurn](https://slashui.dev/docs/agent-turn), [Deploy](https://slashui.dev/docs/deploy) |
| Agent | [PromptBox](https://slashui.dev/docs/prompt-box), [Transcript](https://slashui.dev/docs/transcript), [StreamingTurn](https://slashui.dev/docs/streaming-turn), [ToolCallTree](https://slashui.dev/docs/tool-call-tree), [DiffApproval](https://slashui.dev/docs/diff-approval), [PermissionCard](https://slashui.dev/docs/permission-card), [PlanList](https://slashui.dev/docs/plan-list), [AgentRun](https://slashui.dev/docs/agent-run), [AgentHealth](https://slashui.dev/docs/agent-health), [ContextMeter](https://slashui.dev/docs/context-meter), [ThinkingIndicator](https://slashui.dev/docs/thinking-indicator), [TokenStatusBar](https://slashui.dev/docs/token-status-bar) |
| Questions | [TextInput](https://slashui.dev/docs/text-input), [PasswordInput](https://slashui.dev/docs/password-input), [Confirm](https://slashui.dev/docs/confirm), [Select](https://slashui.dev/docs/select), [MultiSelect](https://slashui.dev/docs/multi-select), [SearchableSelect](https://slashui.dev/docs/searchable-select), [Wizard](https://slashui.dev/docs/wizard), [ModelSelector](https://slashui.dev/docs/model-selector) |
| Data | [DiffView](https://slashui.dev/docs/diff-view), [Table](https://slashui.dev/docs/table), [KeyValueList](https://slashui.dev/docs/key-value-list), [LogView](https://slashui.dev/docs/log-view), [Tree](https://slashui.dev/docs/tree) |
| Charts | [UsageChart](https://slashui.dev/docs/usage-chart), [ActivityLanes](https://slashui.dev/docs/activity-lanes), [ActivityMap](https://slashui.dev/docs/activity-map), [BeforeAfter](https://slashui.dev/docs/before-after), [DotHistogram](https://slashui.dev/docs/dot-histogram) |
| Motion | [Loader](https://slashui.dev/docs/loader), [UpdateCard](https://slashui.dev/docs/update-card), [DotTitle](https://slashui.dev/docs/dot-title) |
| Layout | [CommandPalette](https://slashui.dev/docs/command-palette), [Tabs](https://slashui.dev/docs/tabs), [SplitPane](https://slashui.dev/docs/split-pane), [Toast](https://slashui.dev/docs/toast), [AppShell](https://slashui.dev/docs/app-shell) |
| Basics | [Box](https://slashui.dev/docs/box), [Stack](https://slashui.dev/docs/stack), [Text](https://slashui.dev/docs/text), [Divider](https://slashui.dev/docs/divider), [Badge](https://slashui.dev/docs/badge), [Spinner](https://slashui.dev/docs/spinner), [Progress](https://slashui.dev/docs/progress), [KeyHints](https://slashui.dev/docs/key-hints) |
| To build your own | [HelpOverlay](https://slashui.dev/docs/help-overlay), [CardFrame](https://slashui.dev/docs/card-frame), [Choices](https://slashui.dev/docs/choices), [Field](https://slashui.dev/docs/field), [OptionRows](https://slashui.dev/docs/option-rows), [States](https://slashui.dev/docs/states), [ChartTitle](https://slashui.dev/docs/chart-title) |

On its page each part runs, and you can change it there: its own options, ten themes, nine accents, six frames, four loaders and the width. The code changes with it. A theme changes every part at once: [Themes](https://slashui.dev/docs/themes).

## What "done properly" means

- **A held key never says yes.** A card waits until you have stopped typing, and an Enter that was meant for something else answers nothing. Mark a question as dangerous and it starts on No.
- **What is finished stays.** It goes into the terminal's own scrollback once, where you can scroll and copy it. Only what still changes is drawn again.
- **You can resize the window at any time.** Rows wrap again, frames stay whole, and old ones don't pile up above. At 48 columns the same screen has its own layout.
- **In a pipe or in CI it is plain text.** The answer goes to stdout and the work to stderr, so a pipe gets only what you asked for. When nobody can answer a question, it names the option to pass and leaves with exit code 1.
- **Without colour it still says everything.** Every state has a mark or a word. It works with all colours, 256, 16 or none, and in terminals that only have plain characters.
- **There is a mode for screen readers.** With `SLASHTUI_SCREEN_READER=1` each finished thing is written once, as lines, without frames and without anything that moves.

## What's yours, and what stays in the package

The files you copy are the look: layout, words, marks, colours. Change them like any other file in your project.

`@slashtui/core` is what they do: keys, typing, approvals, scrolling, and staying correct while someone drags the window. A fix there comes with `npm update`, and your files don't change.

## With a coding agent

```sh
npx skills add https://slashui.dev
```

That teaches Claude Code, Cursor or Codex where to find a part, how to add it and how to look at the screen it made. Or give it [llms.txt](https://slashui.dev/llms.txt). It's written from the source, so it can't name a prop that doesn't exist.

## More

- [Connect your model](https://slashui.dev/docs/connect): from a model's stream to a screen
- [Logs and CI](https://slashui.dev/docs/logs): what your app does when nobody is there
- [Where it was checked](COMPATIBILITY.md): terminals, and the limits we know
- [What's new](CHANGELOG.md)
- [Work on it](CONTRIBUTING.md)

MIT
