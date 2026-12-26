// A small coding agent with a scripted answer.
//   pnpm example agent                                    in a terminal
//   pnpm example agent "why does it fail?" > answer.txt   only the answer goes into the file
import {parseArgs} from 'node:util';
import {renderApp} from '@slashtui/core';
import {AgentTurn} from '@slashtui/registry/blocks/agent-turn.js';

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {yes: {type: 'boolean', short: 'y'}, 'no-color': {type: 'boolean'}, help: {type: 'boolean', short: 'h'}},
});
const request = positionals.join(' ');

if (values.help) {
  console.log('Usage: agent ["what to do"] [--yes]\n\n  --yes  go on without asking, except for anything with a high risk');
} else if (!request && !process.stdout.isTTY) {
  console.error('[error] Say what to do: agent "why does the test fail?"');
  process.exitCode = 1;
} else {
  renderApp(<AgentTurn request={request || undefined} yes={values.yes} />);
}
