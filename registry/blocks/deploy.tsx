// slashui deploy 0.1.0 https://slashui.dev/docs/deploy
import {formatDuration, useCapabilities, useExit, useLog, useTheme} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {Box} from '../ui/box.js';
import {Confirm} from '../ui/confirm.js';
import {KeyValueList} from '../ui/key-value-list.js';
import {MultiSelect} from '../ui/multi-select.js';
import {Select} from '../ui/select.js';
import {Stack} from '../ui/stack.js';
import {ErrorState} from '../ui/states.js';
import {Text} from '../ui/text.js';
import {ToolCallTree} from '../ui/tool-call-tree.js';
import {checks as allChecks, places, useRun, type Check, type Place} from './deploy-script.js';

export interface DeployProps {
  /** Answers from the command line. What's here isn't asked. */
  env?: Place;
  checks?: readonly Check[];
  /** Production without a question. */
  yes?: boolean;
  /** Below 1 it goes faster. */
  pace?: number;
}

const environments = Object.entries(places).map(([value, {name, address}]) => ({value: value as Place, label: name, hint: address.replace('https://', '')}));

/** A command that asks what it doesn't know, does the work, and says where the result is. */
export function Deploy({env, checks, yes = false, pace}: DeployProps) {
  const {interactive, rows} = useCapabilities();
  const {gap} = useTheme();
  const [place, setPlace] = useState(env);
  const [chosen, setChosen] = useState(checks);
  const [isSure, setIsSure] = useState(yes);
  const [isOff, setIsOff] = useState(false);
  const stop = () => setIsOff(true);
  const asksForYes = place === 'production' && !yes;
  /** An empty row between the answers and the question that's open. */
  const air = (isOpen: boolean) => isOpen && !isOff && rows >= 20 && gap > 0 && <Box height={1} />;
  return (
    <Stack>
      {(!env || !checks || asksForYes) && (
        <Box flexDirection="column">
          {!env && <Select label="Environment" options={environments} flag="--env" onSubmit={setPlace} onCancel={stop} />}
          {air(!env && !!place && !chosen)}
          {place && !checks && <MultiSelect label="Checks" options={allChecks} defaultValue={['types', 'lint', 'tests']} flag="--checks" onSubmit={setChosen} onCancel={stop} />}
          {air((!env || !checks) && !!chosen && asksForYes && !isSure)}
          {chosen && asksForYes && <Confirm message="Deploy to production?" danger yes="Deploy" no="Not now" flag="--yes" onConfirm={() => setIsSure(true)} onCancel={stop} />}
        </Box>
      )}
      {isOff && <Off />}
      {place && chosen && !isOff && (isSure || place === 'staging') && <Work place={place} checks={chosen} pace={pace ?? (interactive ? 1 : 0)} />}
    </Stack>
  );
}

/** Someone said no. It isn't an error, and still what comes after this command in a script must not run. */
function Off() {
  const {icons} = useTheme();
  const exit = useExit();
  useEffect(() => exit(1), [exit]);
  if (useLog('Nothing was deployed')) return null;
  return <Text tone="muted">{`${icons.stopped} Nothing was deployed`}</Text>;
}

function Work({place, checks, pace}: {place: Place; checks: readonly Check[]; pace: number}) {
  const {interactive} = useCapabilities();
  const {steps, status, tookMs} = useRun({place, checks, pace});
  const {name, address, running} = places[place];
  const exit = useExit();
  useLog(`[info] Deploying to ${place}`);
  useLog(status === 'live' ? {to: 'stdout', text: address} : undefined);
  useEffect(() => {
    if (status !== 'running') exit(status === 'live' ? 0 : 1);
  }, [exit, status]);
  return (
    <>
      <ToolCallTree calls={steps} />
      {status === 'live' && <KeyValueList logTo="stderr" items={[...(interactive ? [{key: 'Address', value: address}] : []), {key: 'Took', value: formatDuration(tookMs)}]} />}
      {status === 'failed' && <ErrorState title="Nothing was deployed" detail={`${name} still runs ${running}.`} />}
    </>
  );
}
