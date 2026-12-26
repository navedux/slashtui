// A command that asks what it doesn't know, and works without anyone there when it knows everything.
//   pnpm example deploy                                in a terminal
//   pnpm example deploy --env staging > address.txt    only the address goes into the file
import {parseArgs} from 'node:util';
import {renderApp} from '@slashtui/core';
import {checks as known, places, type Check, type Place} from '@slashtui/registry/blocks/deploy-script.js';
import {Deploy} from '@slashtui/registry/blocks/deploy.js';

const {values} = parseArgs({
  options: {env: {type: 'string'}, checks: {type: 'string'}, yes: {type: 'boolean', short: 'y'}, help: {type: 'boolean', short: 'h'}},
});
const checks = values.checks?.split(',').filter(Boolean);
const wrong = checks?.find(check => !known.some(({value}) => value === check));

function stop(why: string) {
  console.error(`[error] ${why}`);
  process.exitCode = 1;
}

if (values.help) {
  console.log(`Usage: deploy [--env staging|production] [--checks types,lint,tests,browser] [--yes]

  --env     where to
  --checks  what to check first
  --yes     deploy to production without a question`);
} else if (values.env !== undefined && !(values.env in places)) stop(`--env is staging or production, not "${values.env}"`);
else if (wrong) stop(`--checks takes types, lint, tests and browser, not "${wrong}"`);
else renderApp(<Deploy env={values.env as Place | undefined} checks={checks as Check[] | undefined} yes={values.yes} />);
