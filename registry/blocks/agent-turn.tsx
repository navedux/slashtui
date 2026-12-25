// slashtui agent-turn 0.1.0 https://slashui.dev/docs/agent-turn
import {useCapabilities, useExit, useHints, useTheme, type Command} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {Box} from '../ui/box.js';
import {DiffApproval} from '../ui/diff-approval.js';
import {HelpOverlay} from '../ui/help-overlay.js';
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
  /** Sent at once. In a log it's the only way to ask something. */
  request?: string;
  /** Go on without asking. High risk is never part of that. */
  yes?: boolean;
  /** Below 1 it goes faster. */
  pace?: number;
}

/** One whole screen for a coding agent. Start here, then change what you like. */
export function AgentTurn({firstMessage = 'The payment test fails about one time in five. Find out why.', request, yes = false, pace}: AgentTurnProps) {
  const {interactive} = useCapabilities();
  const agent = useAgent({pace: pace ?? (interactive ? 1 : 0), request});
  const {gap} = useTheme();
  const exit = useExit();
  const isWorking = agent.startedAt !== undefined;
  const isDone = !isWorking && agent.entries.length > 0;
  // "Always allow", until the app closes. To keep it longer, save it with your own settings.
  const [allowsEdits, setAllowsEdits] = useState(false);
  useEffect(() => {
    if (isDone && !interactive) exit(0); // nobody is there to ask for more
  }, [exit, interactive, isDone]);
  return (
    <>
      <Transcript entries={agent.entries}>
        {agent.thinking && <Box marginBottom={gap}><ThinkingIndicator /></Box>}
        {agent.plan.length > 0 && <Box marginBottom={gap}><PlanList title="Plan" items={agent.plan} /></Box>}
      </Transcript>
      {agent.asks.map(ask => (
        <Question key={ask.id} ask={ask} yes={yes || (allowsEdits && ask.kind === 'edit')} onAlways={() => setAllowsEdits(true)} />
      ))}
      <PromptBox
        defaultValue={request ? undefined : firstMessage}
        placeholder="Ask for a change, or type / for commands"
        commands={commands}
        mentions={findFiles}
        busy={isWorking}
        onSubmit={agent.send}
        onInterrupt={agent.stop}
      />
      <HelpOverlay />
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

function Question({ask, yes, onAlways}: {ask: Ask; yes: boolean; onAlways(): void}) {
  const {interactive} = useCapabilities();
  const isRisky = ask.kind === 'command' && ask.risk === 'high';
  // What `yes` says by itself. High risk is still asked, and where nobody can answer it doesn't happen.
  const answer = yes && !(isRisky && interactive) ? !isRisky : undefined;
  useEffect(() => {
    if (answer !== undefined) ask.answer(answer);
  }, [answer, ask]);
  if (ask.kind === 'edit') {
    const {filename, before, after} = ask;
    return (
      <DiffApproval
        filename={filename}
        before={before}
        after={after}
        rule="edits in src/pay"
        onEdit={ask.change}
        flag="--yes"
        resolved={answer ? 'approve' : undefined}
        onDecision={(decision, why) => {
          if (decision === 'always') onAlways();
          ask.answer(decision !== 'reject', why);
        }}
      />
    );
  }
  return (
    <PermissionCard
      title="Run this command?"
      action={ask.command}
      risk={ask.risk}
      details={ask.details}
      flag={isRisky ? undefined : '--yes'}
      resolved={answer === undefined ? undefined : answer ? 'once' : 'deny'}
      onDecision={(scope, why) => ask.answer(scope !== 'deny', why)}
    />
  );
}
