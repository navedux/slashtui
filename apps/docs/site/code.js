// How a part is used with what someone chose. The website shows it, and the build writes the first one into the page.

/** A choice as it stands in code: `label="Thinking"`, `height={5}`, `shine` or `shine={false}`. */
function asProp(name, value) {
  if (value === true) return name;
  return typeof value === 'string' && !/["\\\n]/.test(value) ? `${name}="${value}"` : `${name}={${JSON.stringify(value)}}`;
}

/** Puts the values where the example passes its options on. */
export function fillIn(use, values) {
  return Object.entries(values).reduce(
    (code, [name, value]) =>
      name === 'children' ? code.replace('{children}</', () => `${/[{}<>]/.test(value) ? `{${JSON.stringify(value)}}` : value}</`) : code.replace(new RegExp(`\\b${name}=\\{${name}\\}`), () => asProp(name, value)),
    use,
  );
}

/** What a part's page starts with. */
export const usualOf = options => Object.fromEntries(Object.entries(options).map(([name, option]) => [name, typeof option === 'string' ? option : option[0]]));

const inCore = 'slash';
/** The theme someone put together, as code for their app. The usual spinner isn't in it: @slashtui/core 0.1.2 doesn't know its name. */
export function themeCode({theme = inCore, accent, border = 'none', spinner = 'square', density = 'comfortable'}) {
  const from = theme === inCore ? `import {defineTheme, renderApp, slash} from '@slashtui/core';` : `import {defineTheme, renderApp} from '@slashtui/core';\nimport {theme} from './components/slashui/theme.js'; // ${theme}`;
  const lines = [`name: 'mine',`, `extends: ${theme === inCore ? 'slash' : 'theme'},`, accent && `accent: '${accent}',`, `border: '${border}',`, spinner !== 'square' && `spinner: '${spinner}',`];
  return `${from}\n\nconst mine = defineTheme({\n${lines.filter(Boolean).map(line => `  ${line}`).join('\n')}\n});\n\nrenderApp(<App />, {theme: mine, density: '${density}'});`;
}

/** How many columns the name at the top of the website has, on a phone and on the rest. */
export const markWidths = [90, 138];

/** Bigger text than this looks like a poster and not like a terminal. */
export const most = 15;
/**
 * How many columns a part gets in a place, and how big its letters are. It needs 40 of them, and 80 are a usual window.
 * From 62 on it has its wide look: that starts at 60, and an app leaves two free. A place that's only a little too narrow for those gets smaller letters. style.css knows the 465 too.
 */
export function fitIn(width) {
  const room = Math.floor(width / most / 0.6);
  const columns = room < 62 && width >= 465 ? 62 : Math.min(80, Math.max(40, room));
  return {columns, size: Math.min(most, width / columns / 0.6)};
}
