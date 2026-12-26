import type {Step} from '@slashtui/core';

/** What each example does by itself in the demo, and how long one that moves by itself takes. One that isn't here is a still picture. */
export const plays: Record<string, Step[]> = {
  // Two whole screens. The first one asks twice: an edit, and a command it shouldn't run.
  'agent-turn': [1500, ':enter', 9500, ':enter', 6500, ':enter', 2600],
  deploy: [1200, ':enter', 1600, ':enter', 9500],

  'prompt-box': [900, 'Fix @cha', 800, ':down', 500, ':enter', 700, ':enter', 1200, '/re', 900, ':enter'],
  transcript: [3500],
  'streaming-turn': [4500],
  'tool-call-tree': [3800],
  'diff-approval': [2200, ':right', 500, ':right', 700, ':left', 400, ':left', 700, ':enter'],
  'permission-card': [2000, ':right', 500, ':right', 700, ':left', 400, ':left', 700, ':enter'],
  'plan-list': [4500],
  'agent-run': [13_500],
  'thinking-indicator': [6000],
  'token-status-bar': [900, 'Run the test again', 500, ':enter', 4000],

  'text-input': [900, 'Atlas API', 500, ':enter', 1500, ':ctrl+u', 300, 'atlas-api', 600, ':enter'],
  'password-input': [900, 'atl_4f9c21', 500, ':ctrl+r', 1000, ':ctrl+r', 500, ':enter'],
  confirm: [1600, ':left', 1000, ':enter'],
  select: [900, ':down', 350, ':down', 350, ':down', 800, ':enter'],
  'multi-select': [900, ':down', 300, ':down', 300, ':down', 400, ' ', 900, ':enter'],
  'searchable-select': [900, 'pay', 900, ':down', 600, ':enter'],
  wizard: [900, 'atlas-api', 400, ':enter', 900, ':down', 600, ':enter', 900, ' ', 300, ':down', 300, ' ', 600, ':enter', 1500, ':enter'],
  'model-selector': [900, ':down', 400, ':down', 700, ':up', 800, ':enter'],

  table: [900, ':down', 400, ':down', 900, ':enter'],
  'log-view': [3500, ':up', 300, ':up', 300, ':up', 1500, 'f', 1500],
  tree: [900, ':right', 500, ':right', 500, ':right', 900, ':enter'],

  'usage-chart': [10_500],
  'activity-lanes': [10_500],

  loader: [6000],
  'update-card': [2500, ':enter', 6500, ':enter', 900],
  'dot-title': [8000],

  'command-palette': [900, ':ctrl+k', 1100, 'tes', 900, ':enter'],
  tabs: [1200, ':right', 1200, ':right', 900],
  'split-pane': [1200, ':down', 700, ':down', 1200, ':tab', 900],
  toast: [900, 's', 1500, 'd', 2000, ':ctrl+z', 900],
  'app-shell': [4500, ':right', 1500, ':up', 300, ':up', 1200, ':left', 2500],

  spinner: [3500],
  progress: [4000],
  'key-hints': [1500, ' ', 1500, ' ', 900],

  'help-overlay': [1200, '?', 2500],
  'card-frame': [1800, ':right', 700, ':left', 700, ':enter'],
  choices: [1500, ':right', 900, ':enter'],
  field: [900, 'northwind', 900, ':enter'],
  'option-rows': [1200, ':down', 900, ':enter'],
  states: [3000, 'r', 2000],
};
