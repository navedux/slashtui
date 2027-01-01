/** What someone can try on a part's page. In a list the first one is the usual one, and a string is text to type over. */
export type Option = string | readonly (string | number | boolean)[];

export const options: Record<string, Record<string, Option>> = {
  'prompt-box': {placeholder: 'Ask for a change, or type / for commands'},
  'streaming-turn': {showCaret: [true, false], markdown: [true, false]},
  'permission-card': {title: 'Run this command?', risk: ['low', 'medium', 'high']},
  'plan-list': {title: 'Fix the payment test', marks: ['boxes', 'dots', 'ticks']},
  'agent-run': {title: 'Fix the payment test'},
  'agent-health': {title: '4 agents'},
  'context-meter': {height: [5, 3, 8]},
  'thinking-indicator': {label: 'Thinking', variant: ['spinner', 'shimmer'], hint: 'esc to stop'},
  'token-status-bar': {model: 'atlas-2'},

  'text-input': {label: 'Project name', placeholder: 'my-app', hint: 'Also the name of the folder'},
  'password-input': {label: 'Access token', hint: 'From your account page', revealToggle: [true, false]},
  confirm: {message: 'Delete the branch pay/charge-twice?', yes: 'Delete', no: 'Keep it', danger: [true, false]},
  select: {label: 'Template'},
  'multi-select': {label: 'Checks before every deploy'},
  'searchable-select': {label: 'Branch', placeholder: 'Find a branch'},
  wizard: {title: 'New project'},
  'model-selector': {label: 'Model'},

  'diff-view': {highlightWords: [true, false]},
  'key-value-list': {alignValues: [true, false]},
  'log-view': {height: [8, 5, 12], follow: [true, false]},

  'usage-chart': {shape: ['area', 'bars'], height: [8, 5, 12]},
  'activity-lanes': {height: [5, 3, 8]},
  'activity-map': {title: 'This year', note: 'runs a day'},
  'before-after': {showValues: [false, true]},
  'dot-histogram': {height: [8, 4]},

  'update-card': {texture: ['slashes', 'dots', 'rings', 'shades', 'blocks', 'signs', 'hex']},
  loader: {kind: ['shimmer', 'slashes', 'hexagon', 'bars', 'spinner'], label: 'Thinking', speed: ['normal', 'slow', 'fast']},
  'dot-title': {children: 'hello', texture: ['dots', 'slashes'], height: [8, 5, 14], shine: [true, false]},

  'split-pane': {ratio: [0.4, 0.3, 0.6]},
  box: {title: 'Deployed'},
  stack: {gap: [1, 0, 2]},
  divider: {label: 'Today'},
  spinner: {label: 'Looking for changes', variant: ['theme', 'line', 'pulse']},
  progress: {label: 'Uploading 36 files', showPercent: [true, false], indeterminate: [false, true]},
  'card-frame': {title: '4 of 20 tests failed', tone: ['warning', 'danger']},
  choices: {stacked: [false, true]},
  'chart-title': {title: '1.2M', note: 'tokens today', right: 'highest 92k'},
};
