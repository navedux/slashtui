// slashui agent-health 0.1.0 https://slashui.dev/docs/agent-health
import {joinSpans, oneLine, spansWidth, truncateText, useLog, useTheme, useWidth, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {ChartTitle} from './chart-title.js';
import {Line} from './text.js';

export type RunResult = 'ok' | 'slow' | 'failed';

export interface AgentStats {
  name: string;
  /** Oldest first. As many of the last ones show as there's room for. */
  runs: readonly RunResult[];
  /** Beside its number, like "1.2s". */
  note?: string;
}

export interface AgentHealthProps {
  agents: readonly AgentStats[];
  title?: string;
}

const tones = {ok: 'track', slow: 'warning', failed: 'danger'} as const;

/** How many of the runs worked: "98.7%". It's only 100% when nothing failed. */
function works(runs: readonly RunResult[]): string {
  if (runs.length === 0) return 'no runs yet';
  const share = (runs.filter(run => run !== 'failed').length / runs.length) * 100;
  return `${Math.min(share, share < 100 ? 99.9 : 100).toFixed(1).replace(/\.0$/, '')}%`;
}

/** How each agent is doing: one strip each, one mark for every run. Log: a line for each agent. */
export function AgentHealth({agents, title}: AgentHealthProps) {
  const {edge, icons, unicode, gap} = useTheme();
  const width = useWidth().columns - 4;
  const heading = title ?? `${agents.length} ${agents.length === 1 ? 'agent' : 'agents'}`;
  const lines = agents.map(({name, runs, note}) => `${name}: ${works(runs)}${runs.length > 0 ? ` of ${runs.length} runs worked` : ''}${note ? `, ${note}` : ''}`);
  if (useLog({to: 'stdout', text: lines.join('\n') || `${heading}: no runs yet`})) return null;

  const isPainted = unicode && edge('accent') !== undefined;
  const signs = isPainted ? {ok: '▮', slow: '▄', failed: '█'} : {ok: icons.dot, slow: icons.warning, failed: icons.error};
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <ChartTitle title={heading} right={works(agents.flatMap(({runs}) => runs))} />
      {agents.map(({name, runs, note}, i) => {
        const right: Span[] = [...(note ? [{text: `${note}  `, tone: 'muted'} as const] : []), {text: works(runs)}];
        return (
          <Box key={i} flexDirection="column" marginTop={i > 0 ? gap : 0}>
            <Box width={width} justifyContent="space-between">
              <Line spans={[{text: truncateText(oneLine(name), width - spansWidth(right) - 2, {ascii: !unicode}), tone: 'muted'}]} />
              <Line spans={right} />
            </Box>
            <Line spans={joinSpans(runs.slice(-width).map(run => ({text: signs[run], tone: tones[run]})))} />
          </Box>
        );
      })}
    </Box>
  );
}
