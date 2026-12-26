// Starting and leaving
export {renderApp, useExit, type AppOptions, type RunningApp} from './app/render-app.js';
export {print} from './app/print.js';
export {useBoxRows} from './app/box-rows.js';
export {Stage, type StageProps, type Step} from './app/stage.js';
export {useCapabilities, type Capabilities} from './app/capabilities.js';
export {useEditor} from './app/editor.js';
export {useLog, useLogLines} from './app/log.js';
export type {LogLine} from './app/session.js';
export {useToast, useToasts, type ToastInput, type ToastItem} from './app/toasts.js';
export {useWidth, WidthProvider, type Width, type WidthName} from './app/width.js';
export type {ColorLevel, TerminalCapabilities} from './terminal/capabilities.js';

// History
export {
  Scrollback,
  type Block,
  type DrawAt,
  type Drawing,
  type ScrollbackProps,
} from './history/scrollback.js';

// Theme
export {defineTheme, type Room, type Theme, type ThemeInput} from './theme/define.js';
export type {ThemeColors} from './theme/palette.js';
export {slash, spinners} from './theme/slash.js';
export {ThemeProvider, useTheme, type ThemeProviderProps} from './theme/provider.js';
export type {ActiveTheme, FrameStyle, TextStyle} from './theme/active.js';
export type {Ansi16Name, Band, Border, ColorRow, Density, IconName, Role, SpinnerName, Style, Tone} from './theme/roles.js';

// Drawing
export {amount, columnRows, drawDots, highest, letterDots, noise, resample, shade, spreadLabels} from './draw/index.js';

// Time
export {useElapsed, useFrame} from './motion/clock.js';
export {useSteady} from './motion/steady.js';

// Keys
export {
  FocusScope,
  useFocusable,
  useHints,
  useKeys,
  useOwnHints,
  type Focus,
  type FocusScopeProps,
  type Hint,
  type KeyBinding,
  type KeyPress,
  type KeysOptions,
} from './keys/hooks.js';

export {useHelp, type Help, type HelpOptions} from './keys/help.js';
export {usePane, type PaneState} from './keys/panes.js';
export {useTabs, type Tab, type TabsOptions} from './keys/tabs.js';

// Typing, choosing and deciding
export {useCaret} from './input/caret.js';
export {layoutDraft, type Draft, type DraftLayout, type DraftRow} from './input/draft.js';
export {
  useDecision,
  type Decision,
  type DecisionInput,
  type DecisionOption,
  type Risk,
} from './input/decision.js';
export {
  matchCommands,
  usePrompt,
  type Command,
  type Mention,
  type Prompt,
  type PromptMenu,
  type PromptMessage,
  type PromptOptions,
} from './input/prompt.js';
export {usePalette, type Palette, type PaletteOptions, type PaletteRow} from './input/palette.js';
export {useViewport, type Viewport, type ViewportOptions} from './input/viewport.js';
export {useRows, type Rows, type RowsOptions} from './input/rows.js';
export {useScroll, type ScrollOptions} from './input/scroll.js';
export {treeRows, useTree, type Tree, type TreeNode, type TreeOptions, type TreeRow} from './input/tree.js';
export type {InputOptions, Question} from './input/question.js';
export {useTextEntry, type TextEntry, type TextEntryOptions} from './input/text-entry.js';
export {useMultiSelect, useSelect, type MultiSelect, type MultiSelectOptions, type Option, type Select, type SelectOptions} from './input/select.js';
export {useSteps, type StepField, type StepOf, type Steps, type StepsOptions} from './input/steps.js';

// Text
export {codeLines, languageOf} from './text/code.js';
export {diffLines, type Diff, type DiffGap, type DiffLine, type DiffNote, type DiffOptions, type DiffRow, type DiffSource} from './text/diff.js';
export {markdownLines, plainMarkdown, type Line, type MarkdownAt} from './text/markdown.js';
export {formatCost, formatCount, formatDuration} from './text/numbers.js';
export {oneLine, safeText, type SafeOptions} from './text/safe.js';
export {joinSpans, plainText, sliceSpans, spansWidth, wrapHanging, wrapSpans, type Span, type SpanRow} from './text/spans.js';
export {padText, splitCharacters, textWidth, truncateText, wrapText, type Row, type TruncateOptions} from './text/width.js';
