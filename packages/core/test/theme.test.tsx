import {Box, Text} from 'ink';
import {describe, expect, test} from 'vitest';
import {startApp, type AppOptions} from '../src/app/render-app.js';
import {makeTerm} from '../src/testing/index.js';
import {activate, type Surface} from '../src/theme/active.js';
import {defineTheme} from '../src/theme/define.js';
import {useTheme} from '../src/theme/provider.js';
import {slash, spinners} from '../src/theme/slash.js';

const dark: Surface = {appearance: 'dark', colorLevel: 'truecolor', unicode: true, density: 'comfortable'};

describe('a role becomes what Ink draws', () => {
  test.each([
    ['truecolor', {color: '#F4F4F2'}],
    ['ansi256', {color: 'ansi256(255)'}],
    ['ansi16', {bold: true}],
    ['none', {bold: true}],
  ] as const)('accent at %s', (colorLevel, style) => {
    expect(activate(slash, {...dark, colorLevel}).style('accent')).toEqual(style);
  });

  test('light terminals get the light column, and safe names at 16 colours', () => {
    const light = {...dark, appearance: 'light'} as const;
    expect(activate(slash, light).style('accent')).toEqual({color: '#1A1A1A'});
    expect(activate(slash, {...light, colorLevel: 'ansi16'}).style('danger')).toEqual({color: 'red'});
    expect(activate(slash, {...light, colorLevel: 'ansi16'}).style('warning')).toEqual({});
  });

  test('body text is always the terminal\'s own colour', () => {
    for (const colorLevel of ['truecolor', 'ansi256', 'ansi16', 'none'] as const) {
      expect(activate(slash, {...dark, colorLevel}).style('default')).toEqual({});
    }
  });

  test('a painted band brings its own text colour, and is not painted without colours to do it', () => {
    expect(activate(slash, dark).style('default', 'add')).toEqual({backgroundColor: '#22301C', color: '#EDEDED'});
    expect(activate(slash, dark).style('success', 'add')).toEqual({backgroundColor: '#22301C', color: '#8FC46F'});
    expect(activate(slash, {...dark, colorLevel: 'ansi16'}).style('default', 'add')).toEqual({});
    expect(activate(slash, {...dark, colorLevel: 'none'}).style('default', 'addWord')).toEqual({underline: true});
    expect(activate(slash, dark).style('default', 'selection')).toEqual({backgroundColor: '#2B2B2B', color: '#EDEDED'});
  });
});

describe('frames and marks', () => {
  test('your turn is visible without any colour', () => {
    const plain = activate(slash, {...dark, colorLevel: 'none'});
    expect(plain.frame('subtle', 'rounded')).toMatchObject({borderStyle: 'round', borderDimColor: true});
    expect(plain.frame('accent', 'rounded')).toEqual({borderStyle: 'bold'});
    expect(activate(slash, dark).frame('accent', 'rounded')).toEqual({borderStyle: 'round', borderColor: '#F4F4F2'});
  });

  test('plain characters', () => {
    const ascii = activate(slash, {...dark, unicode: false});
    expect(ascii.frame('accent', 'rounded')).toEqual({borderStyle: 'classic', borderColor: '#F4F4F2'});
    expect([ascii.icons.success, ascii.icons.pointer, ascii.icons.cut]).toEqual(['v', '>', '...']);
    expect(ascii.spinner.join('')).toBe('-\\|/');
    expect([...Object.values(ascii.icons), ...ascii.spinner].join('')).toMatch(/^[\x20-\x7e]*$/);
  });

  test('the square of slash is full and empty in turns, so it also moves in a part that knows nothing about brightness', () => {
    expect(slash.spinner).toBe(spinners.square);
    expect([...new Set(slash.spinner.frames)]).toEqual([slash.icons.current[0], slash.icons.waiting[0]]);
  });

  test('the bar look has a line on the left and nothing else', () => {
    const bar = activate(defineTheme({name: 'bar', border: 'bar'}), dark).frame('accent');
    expect(bar).toMatchObject({borderTop: false, borderRight: false, borderBottom: false, borderStyle: {left: '┃'}, borderColor: '#F4F4F2'});
  });
});

describe('defineTheme', () => {
  test('whatever is left out comes from slash', () => {
    const acme = defineTheme({name: 'acme', dark: {accent: ['#FF5C00', 202, 'bold', 'bold']}});
    expect(activate(acme, dark).style('accent')).toEqual({color: '#FF5C00'});
    expect(activate(acme, dark).style('success')).toEqual({color: '#8FC46F'});
    expect(activate(acme, {...dark, appearance: 'light'}).style('accent')).toEqual({color: '#1A1A1A'});
  });

  test.each([
    [{accent: ['orange', 202, 'bold', 'bold']}, 'accent: "orange" is not a colour like "#FF5C00".'],
    [{accent: ['#FF5C00', 300, 'bold', 'bold']}, 'accent: 300 is not one of the 256 colours. Use 0 to 255.'],
    [{akcent: ['#FF5C00', 202, 'bold', 'bold']}, '"akcent" is not a role. Roles are: text, muted'],
  ])('says what is wrong with %j', (colors, message) => {
    expect(() => defineTheme({name: 'acme', dark: colors as never})).toThrow(message);
  });
});

function Sample() {
  const theme = useTheme();
  return (
    <Box {...theme.frame('accent', 'rounded')}>
      <Text {...theme.style('success')}>{theme.icons.success} done</Text>
      <Text {...theme.style('default', 'add')}> added</Text>
    </Box>
  );
}

async function draw(env: Record<string, string>, options?: AppOptions) {
  const term = makeTerm(60, 12);
  const app = startApp(<Sample />, {stdout: term.stdout, stderr: term.stdout, stdin: term.stdin, env: {TERM_PROGRAM: 'vscode', ...env}}, options);
  await term.settle();
  app.unmount();
  await app.waitUntilExit();
  return {bytes: term.bytes(), text: term.text()};
}

test('what reaches the terminal at each level', async () => {
  const [full, plain, ascii, light] = [
    await draw({SLASHTUI_THEME: 'dark'}),
    await draw({SLASHTUI_THEME: 'dark', NO_COLOR: '1'}),
    await draw({SLASHTUI_THEME: 'dark', SLASHTUI_ASCII: '1'}),
    await draw({}, {appearance: 'light', color: 'ansi256'}),
  ];
  expect(full.bytes).toContain('38;2;143;196;111');
  expect(plain.bytes).not.toMatch(/\x1b\[[\d;]*(?:[34]8;|3[0-7]|4[0-7]|9[0-7])[\d;]*m/);
  expect(plain.text).toContain('┏');
  expect(ascii.text).toMatch(/\+-+\+/);
  expect(ascii.text).not.toMatch(/[^\x00-\x7f]/);
  expect(light.bytes).toContain('38;5;22');
});
