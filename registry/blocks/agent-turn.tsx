// slashtui agent-turn 0.1.0 https://slashui.dev/docs/agent-turn
import {useHints, useTheme, type Command} from '@slashtui/core';
import {Box} from '../ui/box.js';
import {DiffApproval} from '../ui/diff-approval.js';
import {PermissionCard} from '../ui/permission-card.js';
import {PlanList} from '../ui/plan-list.js';
import {PromptBox} from '../ui/prompt-box.js';
import {ThinkingIndicator} from '../ui/thinking-indicator.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {Transcript} from '../ui/transcript.js';
import {useAgent, type Ask} from './agent-turn-script.js';

const commands: Command[] = [
  {id: 'review', label: 'Review', hint: 'Check the changes before you commit'},
  {id: 'resume', label: 'Resume', hint: 'Go back to an earlier session'},
  {id: 'reset', label: 'Reset', hint: 'Clear this conversation'},
];
const files = ['src/pay/charge.ts', 'src/pay/refund.ts', 'test/charge.test.ts'];
const findFiles = (query: string) => files.filter(file => file.includes(query)).map(file => ({id: file, label: file}));

export interface AgentTurnProps {
  /** Already written in the prompt. */
  firstMessage?: string;
  /** Below 1 it goes faster. */
  pace?: number;
}

/** One whole screen for a coding agent. Start here, then change what you like. */
export function AgentTurn({firstMessage = 'The payment test fails about one time in five. Find out why.', pace}: AgentTurnProps) {
  const agent = useAgent({pace});
  const {gap} = useTheme();
  const isWorking = agent.startedAt !== undefined;
  return (
    <>
      <Transcript entries={agent.entries} />
      {agent.thinking && (
        <Box marginBottom={gap} flexShrink={0}>
          <ThinkingIndicator />
        </Box>
      )}
      {agent.plan.length > 0 && (
        <Box marginBottom={gap} flexShrink={0}>
          <PlanList title="Plan" items={agent.plan} />
        </Box>
      )}
      {agent.asks.map(ask => <Question key={ask.id} ask={ask} />)}
      <PromptBox
        defaultValue={firstMessage}
        placeholder="Ask for a change, or type / for commands"
        commands={commands}
        mentions={findFiles}
        busy={isWorking}
        onSubmit={agent.send}
        onInterrupt={agent.stop}
      />
      <TokenStatusBar
        hints={useHints()}
        status={isWorking && agent.asks.length === 0 ? 'working' : 'idle'}
        startedAt={agent.startedAt}
        model="atlas-2"
        contextUsed={agent.contextUsed}
        contextLimit={200_000}
      />
    </>
  );
}

function Question({ask}: {ask: Ask}) {
  if (ask.kind === 'edit') {
    const {filename, before, after} = ask;
    return (
      <DiffApproval
        filename={filename}
        before={before}
        after={after}
        rule="edits in src/pay"
        onEdit={ask.change}
        onDecision={(decision, why) => ask.answer(decision !== 'reject', why)}
      />
    );
  }
  return (
    <PermissionCard
      title="Run this command?"
      action={ask.command}
      risk={ask.risk}
      details={ask.details}
      onDecision={(scope, why) => ask.answer(scope !== 'deny', why)}
    />
  );
}
