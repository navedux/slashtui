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
/** The theme someone put together, as code for their app. */
export function themeCode({theme = inCore, accent, border = 'none', spinner = 'dots', density = 'comfortable'}) {
  const from = theme === inCore ? `import {defineTheme, renderApp, slash} from '@slashtui/core';` : `import {defineTheme, renderApp} from '@slashtui/core';\nimport {theme} from './components/slashui/theme.js'; // ${theme}`;
  const lines = [`name: 'mine',`, `extends: ${theme === inCore ? 'slash' : 'theme'},`, accent && `accent: '${accent}',`, `border: '${border}',`, `spinner: '${spinner}',`];
  return `${from}\n\nconst mine = defineTheme({\n${lines.filter(Boolean).map(line => `  ${line}`).join('\n')}\n});\n\nrenderApp(<App />, {theme: mine, density: '${density}'});`;
}

/** How many columns the name at the top of the website has, on a phone and on the rest. */
export const markWidths = [90, 138];
