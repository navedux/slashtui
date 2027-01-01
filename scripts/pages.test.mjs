import {createHash} from 'node:crypto';
import {existsSync, mkdtempSync, readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';
import {freeProblems} from './check-free.mjs';
import {buildPages, pathOf, writePages} from './pages.mjs';
import {buildRegistry} from './registry.mjs';

const {parts, guides, files} = buildPages();
const {items} = buildRegistry();
const copied = items.filter(({categories}) => !['examples', 'themes'].includes(categories[0]));

test('every part that can be copied has a page', () => {
  expect(parts.map(({name}) => name).toSorted()).toEqual(copied.map(({name}) => name).toSorted());
  expect(parts.every(({group}) => group)).toBe(true);
});

describe.each(parts.map(part => [part.name, part]))('%s', (name, {title, line, words, components, keys, types}) => {
  const page = files.get(`docs/${name}.md`);

  test('has other words to find it by, and none that it says already', () => {
    expect(words).toMatch(/^[a-z]+(?: [a-z]+)*(?:, [a-z]+(?: [a-z]+)*)+$/);
    expect(words.split(', ').filter(word => `${title} ${line}`.toLowerCase().includes(word))).toEqual([]);
  });

  test('says how to add it and how to import it, and has a whole example', () => {
    expect(page.startsWith(`# ${title}\n`)).toBe(true);
    // Where the command puts it depends on the project.
    expect(page).toContain("`src/components/slashui/` when there's a `src` folder");
    expect(page).toContain(`npx shadcn@latest add https://slashui.dev/r/${name}.json\n`);
    expect(page).toMatch(new RegExp(`^import \\{.+\\} from './components/slashui/${name}\\.js';$`, 'm'));
    const demo = items.find(item => item.name === `${name}-demo`);
    if (!demo) return expect(page).toContain(`renderApp(<${title} />);`);
    expect(page).toContain(`npx tsx components/slashui/examples/${name}-demo.tsx\``);
    expect(page).toContain('(or `src/components/…`)');
    // What lands in someone's project, with the paths for a file next to `components`, where people paste it.
    const [, ...lines] = demo.files[0].content.split('\n');
    expect(page).toContain(lines.join('\n').replaceAll("from '../", "from './components/slashui/"));
  });

  test('has every prop of everything in the file, every key, and what a log gets', () => {
    const {files: [{content}], meta} = items.find(item => item.name === name);
    const exported = [...content.matchAll(/^export function ([A-Z]\w*)(?:<[^(]*>)?\((.?)/gm)];
    expect(components.map(component => component.name).toSorted()).toEqual(exported.map(([, component]) => component).toSorted());
    for (const [, component, takes] of exported) {
      const {props} = components.find(one => one.name === component);
      expect(props.length > 0, `${component} takes ${takes === ')' ? 'nothing' : 'props'}`).toBe(takes !== ')');
      for (const prop of props) expect(page, component).toMatch(new RegExp(`^ {2}${prop.name}\\??: `, 'm'));
    }
    for (const {does} of meta.keys ?? []) expect(page).toContain(does);
    expect(keys.length).toBe(meta.keys?.length ?? 0);
    expect(page).toContain(meta.log);
  });

  test('explains every type it names', () => {
    const known = new Set(['ReactNode', 'Ref', 'DOMElement', 'Promise', 'Date', 'Set', 'ReadonlySet', 'Omit', 'Pick', 'Extract', 'Exclude', 'Record', 'Partial', 'NonNullable', ...types.map(type => type.name)]);
    // `[Key in …]` has a name only it knows.
    const takes = new Set([...[...components, ...types].flatMap(one => one.takes), ...types.flatMap(({code}) => Array.from(code.matchAll(/\[(\w+) in /g), ([, key]) => key))]);
    const named = [...components.flatMap(({props}) => props.map(({type}) => type)), ...types.map(({code}) => code.replaceAll(/\/\*\*.*?\*\/|\/\/.*|'[^'\n]*'/g, ''))];
    for (const type of named) for (const [word] of type.replaceAll(/'[^']*'/g, '').matchAll(/\b[A-Z]\w+\b/g)) if (!takes.has(word)) expect(known, type).toContain(word);
  });
});

test('a type that has a namesake inside core is the one people can import', () => {
  expect(files.get('docs/prompt-box.md')).toContain('interface Command {\n  id: string;\n  label: string;');
});

test('a name that stands for a type says what that type has to be', () => {
  expect(files.get('docs/select.md')).toContain('interface SelectProps<Value extends string> {');
});

test('every guide has other words to find it by', () => {
  for (const {title, words} of guides) {
    expect(words, title).toMatch(/^[a-z]+(?: [a-z]+)*(?:, [a-z]+(?: [a-z]+)*)+$/);
    expect(words.split(', ').filter(word => title.toLowerCase().includes(word)), title).toEqual([]);
  }
});

test('a whole screen says where your own work goes, and what it has to give back', () => {
  const page = files.get('docs/agent-turn.md');
  expect(page).toContain('Put your own agent here');
  expect(page).toContain('components/slashui/agent-turn-script.ts');
  expect(page).toMatch(/interface Agent \{[^}]*entries: TranscriptEntry\[\];/);
  expect(files.get('docs/deploy.md')).toMatch(/interface Run \{/);
});

describe('the files for agents', () => {
  const folder = mkdtempSync(join(tmpdir(), 'slashtui-pages-'));
  writePages(folder);
  const read = path => readFileSync(join(folder, path), 'utf8');

  test('every link to the site has a file behind it', () => {
    const texts = [...files.values(), ...items.map(({docs, registryDependencies}) => `${docs} ${registryDependencies.join(' ')}`)];
    const links = new Set(texts.flatMap(text => Array.from(text.matchAll(/https:\/\/slashui\.dev\/([\w./-]*\w)/g), ([, path]) => path)));
    expect(links.size).toBeGreaterThan(80);
    // A page has an address without .md for people, and `<part>` stands for any of them.
    for (const path of links) expect(existsSync(join(folder, path)) || existsSync(join(folder, `${path}.md`)), path).toBe(true);
  });

  test('llms.txt has rules, every guide and every part, and llms-full.txt has all of their pages', () => {
    const short = read('llms.txt');
    const long = read('llms-full.txt');
    expect(short).toMatch(/^# slashui\n\n> .+\n/);
    expect(short).toContain('renderApp()');
    for (const one of [...guides, ...parts]) {
      expect(short).toContain(`- [${one.title}](https://slashui.dev${pathOf(one)}.md): `);
      expect(long).toContain(read(`${pathOf(one).slice(1)}.md`).trim());
    }
    expect(short.length).toBeLessThan(20_000);
    expect(short).toContain('put `.md` behind its address');
  });

  test('an agent that was sent to one part finds the rules and the other parts from there', () => {
    for (const {name} of parts) expect(read(`docs/${name}.md`).split('## Add it')[0], name).toContain('https://slashui.dev/llms.txt');
  });

  test('all parts and the changelog are there as text too', () => {
    const list = read('parts.md');
    expect(list).toMatch(/^# /);
    for (const {title, name, line} of parts) expect(list).toContain(`- [${title}](https://slashui.dev/docs/${name}.md): ${line}`);
    expect(read('changelog.md')).toBe(readFileSync(join(import.meta.dirname, '../CHANGELOG.md'), 'utf8'));
  });

  test('the skill can be found and checked', () => {
    const {skills: [skill, ...more]} = JSON.parse(read('.well-known/agent-skills/index.json'));
    expect(more).toEqual([]);
    const text = readFileSync(join(folder, skill.url));
    expect(skill.digest).toBe(`sha256:${createHash('sha256').update(text).digest('hex')}`);
    const [, name, description] = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(text.toString());
    expect(skill).toMatchObject({name, description, type: 'skill-md'});
    // Claude Code cuts it there.
    expect(description.length).toBeLessThan(1000);
  });

  test('the registry is there too', () => {
    expect(JSON.parse(read('r/registry.json')).items.length).toBe(items.length);
    expect(JSON.parse(read('r/select.json')).name).toBe('select');
  });
});

test('what is free stays free: a name that is gone, or a new one nobody wrote down, is a problem', () => {
  const free = JSON.parse(readFileSync(join(import.meta.dirname, '../free-forever.json'), 'utf8'));
  const names = items.filter(({categories}) => categories[0] !== 'examples').map(({name}) => name);
  expect(freeProblems(free, names)).toEqual([]);
  expect(freeProblems(free, names.filter(name => name !== 'table'))).toEqual([expect.stringContaining('table')]);
  expect(freeProblems(free, [...names, 'calendar'])).toEqual([expect.stringContaining('calendar')]);
});
