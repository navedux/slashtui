// What people and agents read about each part. Written from the source, so it can't say something the code doesn't do.
//   node scripts/pages.mjs <folder>     r/*.json, a page per part and guide, llms.txt and the skill
import {createHash} from 'node:crypto';
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {roles} from '../packages/core/src/theme/roles.ts';
import groups from '../registry/groups.json' with {type: 'json'};
import {propsOf} from './props.mjs';
import {aliases, interfaces, runnable, site, writeRegistry} from './registry.mjs';

const root = join(import.meta.dirname, '..');
const read = path => readFileSync(join(root, path), 'utf8');

export const addCommand = name => `npx shadcn@latest add ${site}/r/${name}.json`;
/** The address of a part or a guide. The one for agents is short, because people type it and say it. */
export const pathOf = ({name}) => (name === 'coding-agents' ? '/agents' : `/docs/${name}`);

// Worked out, because nobody can read `Exclude<Role, …>`.
const tones = ['default', ...roles.filter(role => role !== 'text' && !/Band$|Word$|^onAccent$/.test(role))];
const special = {Tone: {takes: [], code: `type Tone = ${tones.map(tone => `'${tone}'`).join(' | ')};`}};
const fromElsewhere = new Set(['ReactNode', 'Ref', 'DOMElement', 'Promise', 'Date', 'Set', 'ReadonlySet', 'Omit', 'Pick', 'Extract', 'Exclude', 'Record', 'Partial', 'Required', 'Readonly', 'Parameters', 'ReturnType', 'NonNullable']);

const asInterface = (name, written, {props, ink}) =>
  [
    `interface ${name}${written.length > 0 ? `<${written.join(', ')}>` : ''} {`,
    ...props.flatMap(({name: prop, required, type, doc, default: value}) => {
      const note = [doc, value && `Default: ${value}`].filter(Boolean).join(' ');
      return [...(note ? [`  /** ${note} */`] : []), `  ${prop}${required ? '' : '?'}: ${type};`];
    }),
    ...(ink ? [`  // and everything Ink's ${ink} takes`] : []),
    '}',
  ].join('\n');

/** The one people can import, when something inside core has the same name. */
function typeCalled(name) {
  const [first, second] = [aliases.get(name), interfaces.get(name)].filter(Boolean).toSorted((a, b) => Number(b.isExported) - Number(a.isExported));
  if (!first) throw new Error(`A page names ${name}, and that is nowhere`);
  if (first.isTwice || first.isExported === second?.isExported) throw new Error(`A page names ${name}, and there are two of them`);
  return first;
}

/** Every type those lines name, and every type these name. */
function typesFor(texts, known) {
  const found = new Map();
  const look = text => {
    // `[Key in …]` has a name only it knows.
    const inside = new Set(Array.from(text.matchAll(/\[(\w+) in /g), ([, key]) => key));
    for (const [name] of text.replaceAll(/\/\*\*.*?\*\/|\/\/.*|'[^'\n]*'/g, '').matchAll(/\b[A-Z]\w+\b/g)) {
      if (known.has(name) || inside.has(name) || found.has(name) || fromElsewhere.has(name)) continue;
      const declared = special[name] ?? typeCalled(name);
      const {takes, written} = declared;
      const code = declared.code ?? asInterface(name, written, propsOf(name, interfaces));
      found.set(name, {name, takes, code});
      const outer = known;
      known = new Set([...known, ...takes]);
      look(code);
      known = outer;
    }
  };
  for (const text of texts) look(text);
  return [...found.values()];
}

/** What a file exports to put on screen: its comment, and its props. */
function componentsIn(source) {
  return Array.from(source.matchAll(/^\/\*\* (.*?) \*\/\nexport function ([A-Z]\w*)/gm), ([, line, name]) => {
    const {takes = [], written = []} = interfaces.get(`${name}Props`) ?? {};
    return {name, line, takes, written, ...(interfaces.has(`${name}Props`) ? propsOf(`${name}Props`, interfaces) : {props: []})};
  });
}

/** A whole screen runs on a pretend one of these. Its file says at the top what to do with it. */
function scriptOf(name) {
  const source = read(`registry/blocks/${name}-script.ts`);
  const [, gives] = /^export function use\w+\(.*\): (\w+) \{$/m.exec(source);
  return {
    file: `components/slashui/${name}-script.ts`,
    line: Array.from(/^.*\n((?:\/\/ .*\n)+)/.exec(source)[1].matchAll(/\/\/ (.*)\n/g), ([, text]) => text).join(' '),
    types: typesFor([gives], new Set()),
  };
}

/** The same example for a file next to `components`, which is where people paste it. */
const pasted = code => code.replace(/^\/\/ slashui .+\n/, '').replaceAll("from '../", "from './components/slashui/");

/** A part's own piece of its example. Some files have no component with the part's name, so then it's another one from the file. */
export function pieceOf(name, title, others = []) {
  const source = read(`registry/examples/${name}.tsx`);
  const demo = source.indexOf(`export function ${title}Demo`);
  title = [title, ...others].find(one => new RegExp(`<${one}[\\s<>]`).test(source));
  const isPart = new RegExp(`<${title}(?=[\\s<>])`, 'g');
  isPart.lastIndex = demo;
  const start = (isPart.exec(source) ?? isPart.exec(source)).index; // some have it in a helper above
  let depth = 0;
  let end = source.indexOf(`<${title}`, start) + title.length + 1;
  if (source[end] === '<') end = source.indexOf('>', end) + 1; // <Wizard<Project>
  for (; end < source.length; end++) {
    if (source[end] === '{') depth++;
    if (source[end] === '}') depth--;
    if (depth > 0 || source[end] !== '>') continue;
    const closes = `</${title}>`;
    end = source[end - 1] === '/' ? end + 1 : source.indexOf(closes, end) + closes.length;
    break;
  }
  const indent = /^ */.exec(source.slice(source.lastIndexOf('\n', start) + 1))[0];
  return source.slice(start, end).replaceAll(`\n${indent}`, '\n');
}

const everywhere = new Set(['useTheme', 'useWidth', 'useCapabilities', 'useLog', 'useLogLines', 'useFrame', 'useElapsed', 'useSteady', 'useCaret', 'useBoxRows', 'useExit', 'useHints', 'useOwnHints']);

/** Everything a page about a part says, for Markdown and for the website. */
function pageOf({name, title, description, categories: [group], meta}) {
  const isBlock = group === 'blocks';
  const source = read(`registry/${isBlock ? 'blocks' : 'ui'}/${name}.tsx`);
  const components = componentsIn(source).toSorted((a, b) => Number(b.name === title) - Number(a.name === title));
  const known = new Set(components.flatMap(({takes}) => takes));
  const [line, ...more] = description.split(/(?<=\.) /);
  const demo = `components/slashui/examples/${name}-demo.tsx`;
  const file = `./components/slashui/${name}.js`;
  const start = `import {renderApp} from '@slashtui/core';\nimport {${title}} from '${file}';\n\nrenderApp(<${title} />);\n`;
  const used = isBlock ? `import {${title}} from '${file}';` : /^import \{.+\} from '\.\.\/ui\/[a-z-]+\.js';$/m.exec(read(`registry/examples/${name}.tsx`).split('\n').filter(text => text.includes(`/${name}.js'`)).join('\n'))[0].replace(`../ui/${name}.js`, file).replaceAll(/, type \w+|type \w+, /g, '');
  return {
    name,
    title,
    ...(isBlock && {script: scriptOf(name)}),
    group: groups[group],
    line,
    more: more.join(' '),
    words: meta.words,
    use: used,
    ...(!isBlock && {piece: pieceOf(name, title, components.map(one => one.name))}),
    example: isBlock ? {code: start} : {code: pasted(runnable(name, title)), add: addCommand(`${name}-demo`), run: `npx tsx ${demo}`},
    components,
    types: typesFor(components.flatMap(({props}) => props.map(({type}) => type)), known),
    keys: meta?.keys ?? [],
    log: meta.log,
    /** Where what it does lives, when that isn't in the file. */
    hooks: Array.from(new Set(Array.from(/^import \{(.+)\} from '@slashtui\/core';$/m.exec(source)[1].matchAll(/\b(?:use\w+|Scrollback)\b/g), ([hook]) => hook))).filter(hook => !everywhere.has(hook)),
    madeOf: Array.from(source.matchAll(/^import .+ from '\.\.?\/(?:ui\/)?([a-z-]+)\.js';$/gm), ([, other]) => other).filter(other => !other.startsWith(name)),
  };
}

const names = {up: 'Up', down: 'Down', left: 'Left', right: 'Right', enter: 'Enter', esc: 'Esc', tab: 'Tab', space: 'Space', home: 'Home', end: 'End', pageup: 'Page Up', pagedown: 'Page Down', backspace: 'Backspace', delete: 'Delete', ctrl: 'Ctrl', alt: 'Alt', shift: 'Shift'};
/** `ctrl+j` as people write it: Ctrl+J. */
export const keyInWords = key => (key.length > 1 ? key.split('+').map(part => names[part] ?? (part.length === 1 ? part.toUpperCase() : part)).join('+') : key);
const isRow = keys => keys.length > 2 && keys.every((key, i) => key === String(i + 1));
export const keysInWords = keys => (isRow(keys) ? `1 to ${keys.length}` : keys.map(keyInWords).join(', '));
const inList = words => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words.join(''));
const code = (text, language) => `\`\`\`${language}\n${text.trim()}\n\`\`\``;

/** What to change where, in sentences. Backticks and links are Markdown. */
export function makeItYours({name, title, hooks, madeOf}) {
  return [
    `\`components/slashui/${name}.tsx\` is your file now. Change its words, marks, spacing and order there. Nothing of ours ever writes over it unless you ask for that.`,
    hooks.length > 0 && `What ${title} does lives in ${inList(hooks.map(hook => `\`${hook}${hook.startsWith('use') ? '()' : ''}\``))} from \`@slashtui/core\`, so a fix arrives with \`npm update\` and your file stays as it is. For something that looks quite different, call the same hook in a file of your own.`,
    madeOf.length > 0 && `It's drawn with ${inList(madeOf.map(other => `\`${other}\``))}, copied next to it. A change in one of those shows in every part that uses it.`,
    `Colours, frames and marks come from the theme, for all parts at once: [Themes](${site}/docs/themes.md).`,
  ].filter(Boolean);
}

export function partAsMarkdown(page) {
  const {name, title, line, more, use, example, script, components, types, keys, log} = page;
  const withProps = components.filter(({props}) => props.length > 0);
  return `${[
    `# ${title}`,
    line,
    more,
    `The other parts, and the rules for all of them: ${site}/llms.txt`,
    '## Add it',
    code(addCommand(name), 'sh'),
    `It lands in \`components/slashui/\`, or in \`src/components/slashui/\` when there's a \`src\` folder, with the parts it's made of. Then, in a file next to \`components\`:`,
    code(use, 'tsx'),
    '## Example',
    script ? 'A whole app:' : `A whole app. Paste it into a file next to \`components\`, or add it with \`${example.add}\` and run it with \`${example.run}\` (or \`src/components/…\`).`,
    code(example.code, 'tsx'),
    ...(script ? ['## Put your own work in', `\`${script.file}\`: ${script.line}`, code(script.types.map(type => type.code).join('\n\n'), 'ts')] : []),
    ...(withProps.length > 0
      ? [
          '## Props',
          ...withProps.flatMap(({name: component, line: what, written, props, ink}) => [
            ...(withProps.length > 1 || component !== title ? [`### ${component}`, what] : []),
            code(asInterface(`${component}Props`, written, {props, ink}), 'ts'),
          ]),
          ...(types.length > 0 ? ['### Types', code(types.map(type => type.code).join('\n\n'), 'ts')] : []),
        ]
      : []),
    ...(keys.length > 0 ? ['## Keys', ['| Key | What it does |', '|---|---|', ...keys.map(({keys: some, does}) => `| ${keysInWords(some)} | ${does.replaceAll('|', '\\|')} |`)].join('\n')] : []),
    '## In a log',
    `${log} More about [logs and CI](${site}/docs/logs.md).`,
    '## Make it yours',
    makeItYours(page).map(text => `- ${text}`).join('\n'),
  ]
    .filter(Boolean)
    .join('\n\n')}\n`;
}

/** A guide is a Markdown file: its title, one sentence, and the rest. */
function guideOf([name, words]) {
  const text = read(`apps/docs/guides/${name}.md`);
  const [, title, line] = /^# (.+)\n\n(.+)\n/.exec(text);
  return {name, title, line, words, text};
}
/** In the order someone would read them, with other words people look for them by. */
const order = {
  start: 'install, setup, set up, quick start, first app, requirements',
  connect: 'openai, anthropic, llm, api, streaming, chat',
  'coding-agents': 'agents, claude code, cursor, codex, mcp, skill',
  keys: 'keyboard, shortcuts, hotkeys, ctrl',
  logs: 'exit codes, pipe, flags, no color, screen reader, accessibility',
  themes: 'colours, colors, dark mode, light mode, frames, borders',
  testing: 'test, screenshot, snapshot, check',
  'what-is-a-tui': 'terminal user interface, cli, gui, meaning',
  'react-tui-libraries': 'compare, alternatives, ink, opentui',
};

const summary = 'Ready-made terminal UI components for AI agents and command line tools, built with Ink, React and TypeScript.';

const entry = one => `- [${one.title}](${site}${pathOf(one)}.md): ${[one.line, one.more].filter(Boolean).join(' ')}`;
const byKind = parts => Object.values(groups).map(group => `## ${group}\n\n${parts.filter(part => part.group === group).map(entry).join('\n')}`).join('\n\n');

function shortList(parts, guides) {
  return `# slashui

> ${summary} One command copies a part into the project, and it's yours to change. What a part does (keys, history, approvals, typing) stays in the npm package \`@slashtui/core\`.

## Rules for agents

- Add a part with \`${addCommand('<part>')}\`. It works in any folder with a package.json, and needs no components.json. Look in this list before you write a part yourself.
- Read \`${site}/docs/<part>.md\` before you use one. Use only the props that are on that page.
- Start the app with \`renderApp()\` from \`@slashtui/core\`, never with \`render()\` from Ink. Leave with \`useExit()\`, never with \`process.exit()\`.
- Don't use \`console.log\` while the app runs. \`useLog()\` writes a line, and \`print()\` shows one part and leaves.
- Take keys with \`useKeys()\`, never with Ink's \`useInput()\`. Then a letter someone types never runs a command.
- Say what a colour means, like \`tone="danger"\`, and let the theme pick it.
- The files in \`components/slashui/\` belong to the project. Change how they look there, and leave keys, timers and escape codes out of them.
- Give every question a \`flag\`, so a log says which option answers it. Never answer an approval for the person.
- Look at what you made: ${site}/docs/testing.md shows how to get the screen as text.
- Every page of ${site} is also text: put \`.md\` behind its address.
- It needs Node 22, Ink 8, React 19.3, ES modules, and \`"jsx": "react-jsx"\` in tsconfig.json.

## Guides

${guides.map(entry).join('\n')}

${byKind(parts)}

## More

- [Everything on one page](${site}/llms-full.txt): all guides and parts.
- [The registry](${site}/r/registry.json): the same list for the shadcn command and its MCP server.
`;
}

export function buildPages() {
  const listed = ['blocks', 'ui'].flatMap(folder => JSON.parse(read(`registry/${folder}/registry.json`)).items);
  const parts = listed.map(pageOf);
  const guides = Object.entries(order).map(guideOf);
  const missing = readdirSync(join(root, 'apps/docs/guides')).filter(file => !(file.replace('.md', '') in order));
  if (missing.length > 0) throw new Error(`${missing.join(', ')} has no place in the order of the guides`);

  const files = new Map([...guides.map(guide => [guide, guide.text]), ...parts.map(part => [part, partAsMarkdown(part)])].map(([one, text]) => [`${pathOf(one).slice(1)}.md`, text]));
  files.set('llms-full.txt', `# slashui\n\n> ${summary}\n\n${[...files.values()].map(text => text.trim()).join('\n\n---\n\n')}\n`);
  files.set('llms.txt', shortList(parts, guides));
  files.set('parts.md', `# All parts\n\n${parts.length} terminal UI components. The rules for all of them, and the guides: ${site}/llms.txt\n\n${byKind(parts)}\n`);
  files.set('changelog.md', read('CHANGELOG.md'));

  const skill = read('registry/skill/SKILL.md');
  const [, name, description] = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(skill);
  const url = `/.well-known/agent-skills/${name}/SKILL.md`;
  files.set(url.slice(1), skill);
  files.set(
    '.well-known/agent-skills/index.json',
    `${JSON.stringify({$schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json', skills: [{name, type: 'skill-md', description, url, digest: `sha256:${createHash('sha256').update(skill).digest('hex')}`}]}, null, 2)}\n`,
  );
  return {parts, guides, files};
}

export function writePages(folder) {
  const pages = buildPages();
  const {files} = pages;
  writeRegistry(join(folder, 'r'));
  for (const [path, text] of files) {
    mkdirSync(dirname(join(folder, path)), {recursive: true});
    writeFileSync(join(folder, path), text);
  }
  return pages;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const folder = process.argv[2] ?? join(root, 'apps/docs/dist');
  console.log(`${writePages(folder).files.size} files for agents and people, and the registry, in ${folder}`);
}
