import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, test} from 'vitest';

const folder = join(import.meta.dirname, '../ui');
const files = readdirSync(folder).filter(file => file.endsWith('.tsx'));
const read = (file: string) => readFileSync(join(folder, file), 'utf8');

/** What belongs in core, because a bug in it would hurt someone. */
const forbidden: Record<string, RegExp> = {
  'reads keys itself': /\buse(?:Input|Paste|Stdin|Keys)\b/,
  'has an escape code': /\\x1b|\\u001b|\\u\{1b\}|\\e\[|\u001b/i,
  'uses <Static>': /<Static\b|\bStatic\b.*from 'ink'/,
  'has a timer': /\bset(?:Timeout|Interval|Immediate)\b/,
  'reads the environment': /\bprocess\./,
  'has a colour of its own': /#[\da-f]{3,8}\b|\w*color=/i,
};

describe.each(files)('%s', file => {
  const name = file.slice(0, -4);
  const code = read(file);

  test('says what it is and where its page is', () => {
    expect(code.split('\n')[0]).toMatch(new RegExp(`^// slashtui ${name} \\d+\\.\\d+\\.\\d+ https://slashui\\.dev/docs/${name}$`));
  });

  test('holds only the look', () => {
    expect(Object.keys(forbidden).filter(rule => forbidden[rule]!.test(code))).toEqual([]);
  });

  test('uses only core, React and the parts next to it', () => {
    const from = Array.from(code.matchAll(/from '([^']+)'/g), ([, source]) => source!);
    const drawsWithInk = name === 'box' || name === 'text';
    const allowed = (source: string) =>
      source === '@slashtui/core' || source === 'react' || (source === 'ink' && drawsWithInk) || (/^\.\/[a-z-]+\.js$/.test(source) && files.includes(source.slice(2, -3) + '.tsx'));
    expect(from.filter(source => !allowed(source))).toEqual([]);
  });

  test('can be read in one sitting', () => {
    expect(code.split('\n').length).toBeLessThanOrEqual(180);
  });
});
