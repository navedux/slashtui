// A command that asks what it doesn't know, and works without anyone there when it knows everything.
//   pnpm example deploy                                in a terminal
//   pnpm example deploy --env staging > address.txt    only the address goes into the file
import {parseArgs} from 'node:util';
import {renderApp} from '@slashtui/core';
import {checks as known, places, type Check, type Place} from '@slashtui/registry/blocks/deploy-script.js';
import {Deploy} from '@slashtui/registry/blocks/deploy.js';

const {values} = parseArgs({
  options: {env: {type: 'string'}, checks: {type: 'string'}, yes: {type: 'boolean', short: 'y'}, 'no-color': {type: 'boolean'}, help: {type: 'boolean', short: 'h'}},
});
const checks = values.checks?.split(',').filter(Boolean);
// An empty one is a variable nobody has set, and not "check nothing".
const wrong = checks?.length === 0 ? '' : checks?.find(check => !known.some(({value}) => value === check));

function stop(why: string) {
  console.error(`[error] ${why}`);
  process.exitCode = 1;
}

if (values.help) {
  console.log(`Usage: deploy [--env staging|production] [--checks types,lint,tests,browser] [--yes]

  --env     where to
  --checks  what to check first
  --yes     deploy to production without a question`);
} else if (values.env !== undefined && !Object.hasOwn(places, values.env)) stop(`--env is staging or production, not "${values.env}"`);
else if (wrong !== undefined) stop(`--checks takes types, lint, tests and browser, not "${wrong}"`);
else renderApp(<Deploy env={values.env as Place | undefined} checks={checks as Check[] | undefined} yes={values.yes} />);
