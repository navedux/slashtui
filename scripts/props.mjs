// Reads props out of the source, so docs and descriptions can't say something the code doesn't do.
// It knows our own way of writing an interface: one member per line, with its comment above it.

/** Every interface in a file: its name, what stands for a type in it (`written` with what that has to be), what it extends, and its members. */
export function interfacesIn(source) {
  const found = new Map();
  // Another name for the same props, or for some of them.
  for (const [, name, same] of source.matchAll(/^export type (\w+Props) = ([^;{|&]+(?:'[^;{&]*)?);$/gm)) found.set(name, {takes: [], written: [], parents: [same], members: []});
  const heads = /^(?:export )?interface (\w+)(?:<([^{]*?)>)?(?: extends ([^{]+?))? \{\n([\s\S]*?)^\}/gm;
  for (const [, name, takes = '', parents = '', body] of source.matchAll(heads)) {
    const members = [];
    let doc = '';
    let open = '';
    for (const line of body.split('\n')) {
      if (!line.trim()) continue;
      const comment = /^ {2}\/\*\* ?(.*?) ?\*\/$/.exec(line);
      if (comment) {
        doc = comment[1];
        continue;
      }
      open += `${line.replace(/\s*\/\/.*$/, '')}\n`;
      // A member ends at a semicolon two cells in. A type over several lines closes there too.
      if (!line.endsWith(';') || /^ {3,}/.test(line)) continue;
      const member = /^ {2}(\w+)(\?)?(\(|:)([\s\S]*);\n$/.exec(open);
      if (!member) throw new Error(`Can't read this in ${name}: ${open.trim()}`);
      const [, key, optional, kind, rest] = member;
      const type = kind === ':' ? rest.trim() : `(${rest}`.replace(/\): (\w[^()]*)$/, ') => $1');
      // `NoInfer` is a note to TypeScript, and nothing for people who read about a prop.
      members.push({name: key, required: !optional, type: type.replaceAll(/\s+/g, ' ').replaceAll(/NoInfer<(\w+)>/g, '$1'), doc});
      doc = '';
      open = '';
    }
    found.set(name, {takes: splitTop(takes).map(part => /^\w+/.exec(part)[0]), written: splitTop(takes), parents: splitTop(parents), members});
  }
  return found;
}

/** Every `type X = …` in a file, as it's written, with what stands for a type in it. */
export function aliasesIn(source) {
  const found = new Map();
  for (const {0: head, 1: name, 2: takes = '', index} of source.matchAll(/^(?:export )?type (\w+)(?:<([^=]*)>)? =\s*/gm)) {
    const start = index + head.length;
    let end = start;
    for (let depth = 0; depth > 0 || source[end] !== ';'; end++) {
      if ('{(['.includes(source[end])) depth++;
      if ('})]'.includes(source[end])) depth--;
    }
    found.set(name, {takes: splitTop(takes).map(part => /^\w+/.exec(part)[0]), code: source.slice(index, end + 1).replace(/^export /, '')});
  }
  return found;
}

/** What each function gives a prop that nobody passes, under the name of its props. `false`, nothing and "no limit" say nothing new. */
export function defaultsIn(source) {
  const found = new Map();
  for (const [, taken, name] of source.matchAll(/^(?:export )?function \w+(?:<[^(]*>)?\(\{(.*)\}: (\w+)/gm)) {
    const pairs = splitTop(taken).flatMap(part => {
      const [, prop, value] = /^(\w+) = ([\s\S]+)$/.exec(part) ?? [];
      return !prop || /^(false|''|\[\]|\{\}|undefined|Infinity)$|=>/.test(value) ? [] : [[prop, value]];
    });
    if (pairs.length > 0) found.set(name, new Map([...(found.get(name) ?? []), ...pairs]));
  }
  return found;
}

/** `A, Omit<B, 'c' | 'd'>` in two. A comma inside brackets or quotes doesn't count. */
function splitTop(text) {
  const parts = [];
  let depth = 0;
  let quote = '';
  let part = '';
  for (const [i, character] of [...text].entries()) {
    if (quote) quote = character === quote ? '' : quote;
    else if (`'"\``.includes(character)) quote = character;
    else if ('<{([]'.includes(character) && character !== ']') depth++;
    else if ('})]'.includes(character) || (character === '>' && text[i - 1] !== '=')) depth--;
    if (character === ',' && depth === 0 && !quote) {
      parts.push(part.trim());
      part = '';
    } else part += character;
  }
  return [...parts, part.trim()].filter(Boolean);
}

/** `Omit<Options<Value>, 'a' | 'b'>`, `Options<Value[]>` or `Options`, in pieces. */
function readParent(text) {
  const [, how, wrapped] = /^(Omit|Pick)<([\s\S]+)>$/.exec(text) ?? [];
  const [type, keys = ''] = how ? splitTop(wrapped) : [text];
  const [, base, types = ''] = /^(\w+)(?:<([\s\S]+)>)?$/.exec(type);
  return {how, base, types: splitTop(types), named: [...keys.matchAll(/'(\w+)'/g)].map(([, key]) => key)};
}

/** All props of one interface, with what it takes over from others. `ink` says which of Ink's own it also takes. */
export function propsOf(name, interfaces, types = []) {
  const {takes, parents, members, defaults} = interfaces.get(name);
  // `Value` becomes what it stands for here.
  const fill = text => takes.reduce((filled, take, i) => (types[i] ? filled.replaceAll(new RegExp(`\\b${take}\\b`, 'g'), types[i]) : filled), text);
  const props = members.map(member => ({...member, type: fill(member.type)}));
  let ink;
  for (const parent of parents) {
    const {how, base, types: given, named} = readParent(parent);
    if (/^Ink\w+Props$/.test(base)) {
      ink = base.replace(/^Ink|Props$/g, '');
      continue;
    }
    if (!interfaces.has(base)) throw new Error(`${name} takes props from ${base}, and that is nowhere`);
    const own = new Set(props.map(prop => prop.name));
    const taken = propsOf(base, interfaces, given.map(fill)).props;
    props.push(...taken.filter(prop => !own.has(prop.name) && (!how || named.includes(prop.name) === (how === 'Pick'))));
  }
  const all = props.map(prop => (defaults?.has(prop.name) ? {...prop, default: defaults.get(prop.name)} : prop));
  return {props: [...all.filter(({required}) => required), ...all.filter(({required}) => !required)], ink};
}
