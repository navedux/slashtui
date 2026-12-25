// Plays the scripted agent in this terminal. `pnpm look [a|b|c]`
import {createElement} from 'react';
import {parseArgs} from 'node:util';
import {defineTheme, renderApp} from '../packages/core/dist/src/index.js';
import {AgentTurn} from '../registry/dist/blocks/agent-turn.js';

const {values, positionals} = parseArgs({
  allowPositionals: true,
  options: {light: {type: 'boolean'}, dark: {type: 'boolean'}, compact: {type: 'boolean'}, ascii: {type: 'boolean'}, color: {type: 'string'}, pace: {type: 'string'}},
});
const looks = {
  a: defineTheme({name: 'quiet', dark: {accent: [null, null, 'bold', 'bold']}, light: {accent: [null, null, 'bold', 'bold']}}),
  b: undefined,
  c: defineTheme({name: 'bar', border: 'bar'}),
};
const look = positionals[0] ?? 'b';
if (!(look in looks)) {
  console.error(`There is no look "${look}". Use a (quiet), b (amber) or c (bar).`);
  process.exit(1);
}
renderApp(createElement(AgentTurn, {pace: values.pace ? Number(values.pace) : undefined}), {
  theme: looks[look],
  appearance: values.light ? 'light' : values.dark ? 'dark' : 'auto',
  density: values.compact ? 'compact' : 'comfortable',
  ascii: values.ascii,
  color: values.color,
});
