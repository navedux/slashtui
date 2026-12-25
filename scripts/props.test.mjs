import {expect, test} from 'vitest';
import {interfacesIn, propsOf} from './props.mjs';

const source = `
export interface Base<Value> {
  /** What it's called. */
  label: string;
  value?: Value;
  onSubmit?(value: Value): void;
}
export interface Listed<Item extends string = string> {
  options: readonly Item[];
  filter?: boolean | ((option: Item) => boolean);
}
export interface PickOptions<Value extends string> extends Base<Value[]>, Listed<Value> {
  max?: number;
}
export interface PickProps<Value extends string> extends Omit<PickOptions<Value>, 'filter' | 'max'> {
  hint?: string;
}
export interface CityProps extends Omit<PickProps<string>, 'label' | 'options'> {
  /** Where to. */
  cities: string[];
}
`;
const interfaces = interfacesIn(source);
const list = name => propsOf(name, interfaces).props.map(({name, required, type}) => `${name}${required ? '' : '?'}: ${type}`);

test('props that come from another interface, with what it stands for filled in', () => {
  expect(list('PickProps')).toEqual(['label: string', 'options: readonly Value[]', 'hint?: string', 'value?: Value[]', 'onSubmit?: (value: Value[]) => void']);
  expect(list('CityProps')).toEqual(['cities: string[]', 'hint?: string', 'value?: string[]', 'onSubmit?: (value: string[]) => void']);
});

test('nothing in it is mistaken for one of Ink', () => {
  expect(propsOf('PickProps', interfaces).ink).toBeUndefined();
  const inked = interfacesIn('export interface BoxProps extends Omit<InkBoxProps, \'padding\'> {\n  tone?: string;\n}\n');
  expect(propsOf('BoxProps', inked)).toEqual({props: [{name: 'tone', required: false, type: 'string', doc: ''}], ink: 'Box'});
});
