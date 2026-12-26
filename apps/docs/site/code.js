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
