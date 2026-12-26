import {openApp} from '@slashtui/core/testing';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createElement, type ComponentType} from 'react';
import {describe, expect, test} from 'vitest';
import {options} from '../examples/options.js';

process.setMaxListeners(0);
const words = 'My words';
const cases = Object.entries(options).flatMap(([part, all]) =>
  Object.entries(all).flatMap(([prop, option]) => (typeof option === 'string' ? [option, words] : option).map((value, i) => ({part, prop, value, isUsual: i === 0}))),
);
const demoOf = async (part: string): Promise<ComponentType<Record<string, unknown>>> => {
  const module = (await import(`../examples/${part}.tsx`)) as Record<string, ComponentType<Record<string, unknown>>>;
  return Object.values(module).find(value => typeof value === 'function' && value.name.endsWith('Demo'))!;
};

describe.each(Object.keys(options))('%s', part => {
  const source = readFileSync(join(import.meta.dirname, `../examples/${part}.tsx`), 'utf8');
  test.each(Object.entries(options[part]!))('its example passes on %s, and starts with the usual one', (prop, option) => {
    const usual = typeof option === 'string' ? option : option[0];
    expect(source).toContain(prop === 'children' ? '{children}</' : `${prop}={${prop}}`);
    expect(source).toContain(`${prop} = ${typeof usual === 'string' ? `'${usual}'` : usual}`);
  });
});

describe.concurrent('every value draws, and changes something', () => {
  test.concurrent.for(cases.filter(({isUsual}) => !isUsual))('$part, $prop: $value', async ({part, prop, value}, {expect}) => {
    const Demo = await demoOf(part);
    const look = async (props: Record<string, unknown>) => {
      const app = await openApp(createElement(Demo, props), {size: [80, 40]});
      await app.press(600);
      const [text, bytes] = [app.text(), app.bytes()];
      await app.stop();
      return {text, bytes};
    };
    const [usual, other] = [await look({}), await look({[prop]: value})];
    expect(other.text.trim()).not.toBe('');
    if (value === words) expect(other.text.replaceAll(/\s+/g, ' ') + other.bytes).toMatch(prop === 'children' ? /[⣿⡿]/ : words);
    expect(other.bytes).not.toBe(usual.bytes);
  });
});
