import {expect, test} from 'vitest';
import {aliasesIn, defaultsIn, interfacesIn, propsOf} from './props.mjs';

const source = `
export interface Base<Value> {
  /** What it's called. */
  label: string;
  value?: Value;
  onSubmit?(value: Value): void;
}
interface Listed<Item extends string = string> {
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
export type TownProps = CityProps;
export type NameProps = Pick<Base<string>, 'label'>;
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

test('another name for the same props has them too', () => {
  expect(list('TownProps')).toEqual(list('CityProps'));
  expect(list('NameProps')).toEqual(['label: string']);
});

test('props that come from somewhere it does not know are an error, because nobody would miss them', () => {
  const lost = interfacesIn('export interface TagProps extends Nowhere {\n  tone?: string;\n}\n');
  expect(() => propsOf('TagProps', lost)).toThrow('Nowhere');
});

test('what a prop is when nobody says it, from the line that takes the props', () => {
  const found = defaultsIn(`
export function useList<Item extends string>({options, visibleCount = 8, filter = () => true, isOpen = false, label = ''}: PickOptions<Item>): void {}
export function City({cities, hint = 'North, or south', ...rest}: CityProps) {}
`);
  expect(found.get('PickOptions')).toEqual(new Map([['visibleCount', '8']]));
  expect(found.get('CityProps')).toEqual(new Map([['hint', "'North, or south'"]]));

  // What a part says itself wins from what it takes over.
  const named = interfacesIn(source);
  named.get('PickProps').defaults = new Map([['hint', "'Any'"], ['value', '3']]);
  named.get('CityProps').defaults = found.get('CityProps');
  const of = name => Object.fromEntries(propsOf(name, named).props.flatMap(prop => (prop.default ? [[prop.name, prop.default]] : [])));
  expect(of('PickProps')).toEqual({hint: "'Any'", value: '3'});
  expect(of('CityProps')).toEqual({hint: "'North, or south'", value: '3'});
});

test('a type with a name, as it is written, also over several lines', () => {
  const found = aliasesIn("export type Size = 's' | 'm';\ntype Row<Cell> =\n  | {id: string; cells: Cell[]}\n  | {\n      gap: number;\n    };\nconst x = 1;\n");
  expect([...found.keys()]).toEqual(['Size', 'Row']);
  expect(found.get('Size')).toEqual({takes: [], code: "type Size = 's' | 'm';"});
  expect(found.get('Row').takes).toEqual(['Cell']);
  expect(found.get('Row').code.endsWith('gap: number;\n    };')).toBe(true);
});
