import {Box, Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {useMultiSelect, useSelect, type MultiSelectOptions, type Option, type SelectOptions} from '../src/input/select.js';
import {useHints, useKeys} from '../src/keys/hooks.js';
import {keys, open, runAsLog} from './app.js';

type Say = (line: string) => void;
const cities: Option<string>[] = ['Delhi', 'Berlin', 'Lagos', 'Lima', 'Oslo', 'Quito', 'Seoul', 'Turin'].map(label => ({value: label.toLowerCase(), label}));

function One({say, ...more}: Partial<SelectOptions<string>> & {say: Say}) {
  const select = useSelect({label: 'City', options: cities, onSubmit: value => say(`sent:${value}`), ...more});
  if (select.hidden) return null;
  if (select.answer !== undefined) return <Text>done {select.answer}</Text>;
  return (
    <Box flexDirection="column">
      {select.query && <Text>search {select.query.text}</Text>}
      {select.above > 0 && <Text>{select.above} above</Text>}
      {select.rows.map(({option, focused}, i) => <Text key={i}>{focused ? '❯' : '-'}{option.label}</Text>)}
      {select.below > 0 && <Text>{select.below} below</Text>}
      {select.total === 0 && <Text>nothing</Text>}
      {select.error && <Text>wrong: {select.error}</Text>}
    </Box>
  );
}
function Many({say, ...more}: Partial<MultiSelectOptions<string>> & {say: Say}) {
  const select = useMultiSelect({label: 'Cities', options: cities.slice(0, 4), onSubmit: value => say(`sent:${value.join('+')}`), ...more});
  if (select.hidden) return null;
  if (select.answer !== undefined) return <Text>done {select.answer}</Text>;
  return (
    <Box flexDirection="column">
      {select.rows.map(({option, focused, checked}) => <Text key={option.value}>{focused ? '❯' : '-'}{checked ? '[x]' : '[ ]'}{option.label}</Text>)}
      {select.error && <Text>wrong: {select.error}</Text>}
    </Box>
  );
}
const Hints = () => <Text>keys: {useHints().map(({label}) => label).join(', ')}</Text>;
const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};
const {enter, esc, up, down, ctrl} = keys;
const pointer = (app: {rows(): string[]}) => app.rows().find(row => row.startsWith('❯'))?.slice(1);

describe.concurrent('one of a list', () => {
  test('starts on the first, moves, and Enter sends it', async () => {
    const {said, say} = listen();
    const app = await open(<><One say={say} options={cities.slice(0, 3)} /><Hints /></>);
    expect(app.rows()).toEqual(['❯Delhi', '-Berlin', '-Lagos', 'keys: choose, confirm']);
    await app.press(down, 'j', 'k', enter);
    expect(said).toEqual(['sent:berlin']);
    expect(app.rows()[0]).toBe('done Berlin');
    await app.stop();
  });

  test('starts on the value it has, and says where the pointer goes', async () => {
    const {said, say} = listen();
    function Kept() {
      const [value, setValue] = useState('lagos');
      return <One say={say} value={value} onChange={next => (say(`at:${next}`), setValue(next))} />;
    }
    const app = await open(<Kept />);
    expect(pointer(app)).toBe('Lagos');
    await app.press(down, down, enter);
    expect(said).toEqual(['at:lima', 'at:oslo', 'sent:oslo']);
    await app.stop();
  });

  test('two quick keys both count', async () => {
    const {said, say} = listen();
    const app = await open(<One say={say} />);
    await app.press(`${down}${down}${enter}`);
    expect(said).toEqual(['sent:lagos']);
    await app.stop();
  });

  test('stops at the ends, or goes around', async () => {
    const {say} = listen();
    const app = await open(<One say={say} />);
    await app.press(up);
    expect(pointer(app)).toBe('Delhi');
    await app.press(keys.end, down);
    expect(pointer(app)).toBe('Turin');
    await app.press(keys.home);
    expect(pointer(app)).toBe('Delhi');
    await app.stop();
    const round = await open(<One say={say} loop />);
    await round.press(up);
    expect(pointer(round)).toBe('Turin');
    await round.press(down);
    expect(pointer(round)).toBe('Delhi');
    await round.stop();
  });

  test('skips what is off', async () => {
    const {said, say} = listen();
    const options = cities.slice(0, 4).map((city, i) => ({...city, disabled: i === 0 || i === 2}));
    const app = await open(<One say={say} options={options} />);
    expect(pointer(app)).toBe('Berlin');
    await app.press(down);
    expect(pointer(app)).toBe('Lima');
    await app.press('3');
    expect(pointer(app)).toBe('Lima');
    await app.press(up, up, enter);
    expect(said).toEqual(['sent:berlin']);
    await app.stop();
  });

  test('a number moves the pointer and sends nothing', async () => {
    const {said, say} = listen();
    const app = await open(<One say={say} />);
    await app.press('4');
    expect(pointer(app)).toBe('Lima');
    expect(said).toEqual([]);
    await app.stop();
  });

  test('a long list keeps its height, and never says there is one more', async () => {
    const {say} = listen();
    const app = await open(<One say={say} visibleCount={5} />);
    const seen: string[][] = [app.rows()];
    for (let i = 0; i < 7; i++) {
      await app.press(down);
      seen.push(app.rows());
    }
    for (let i = 0; i < 7; i++) {
      await app.press(up);
      seen.push(app.rows());
    }
    await app.stop();
    expect(seen.map(rows => rows.length)).toEqual(seen.map(() => 5));
    expect(seen.filter(rows => rows.some(row => row.startsWith('1 ')))).toEqual([]);
    expect(seen[0]).toEqual(['❯Delhi', '-Berlin', '-Lagos', '-Lima', '4 below']);
    expect(seen[7]).toEqual(['4 above', '-Oslo', '-Quito', '-Seoul', '❯Turin']);
    expect(seen.every(rows => rows.some(row => row.startsWith('❯')))).toBe(true);
  });

  test('two with the same value: the pointer gets past them', async () => {
    const {say} = listen();
    const twice = [cities[0]!, cities[1]!, {...cities[1]!, label: 'Berlin again'}, cities[2]!];
    const app = await open(<One say={say} options={twice} />);
    const seen = [];
    for (let i = 0; i < 3; i++) {
      await app.press(down);
      seen.push(pointer(app));
    }
    await app.press(up);
    expect([...seen, pointer(app)]).toEqual(['Berlin', 'Berlin again', 'Lagos', 'Berlin again']);
    await app.stop();
  });

  test('fits a low window', async () => {
    const {say} = listen();
    const app = await open(<One say={say} />, {size: [80, 11]});
    expect(app.rows().length).toBeLessThanOrEqual(5);
    await app.press(keys.pageDown);
    expect(pointer(app)).toBeDefined();
    await app.stop();
  });

  test('stays on its option when the list changes, and goes to a neighbour when that is gone', async () => {
    const {say} = listen();
    let change: (options: Option<string>[]) => void = () => {};
    function Changing() {
      const [options, setOptions] = useState(cities.slice(0, 4));
      change = setOptions;
      return <One say={say} options={options} />;
    }
    const app = await open(<Changing />);
    await app.press(down, down);
    expect(pointer(app)).toBe('Lagos');
    change([cities[7]!, ...cities.slice(0, 4)]);
    await app.settle();
    expect(pointer(app)).toBe('Lagos');
    change([cities[7]!, cities[0]!, cities[1]!, cities[3]!]);
    await app.settle();
    expect(pointer(app)).toBe('Lima');
    change([]);
    await app.settle();
    expect(app.rows()).toEqual(['nothing']);
    await app.stop();
  });

  test('with nothing to choose, Enter does nothing', async () => {
    const {said, say} = listen();
    const app = await open(<><One say={say} options={[]} onCancel={() => say('cancelled')} /><Hints /></>);
    await app.press(enter, down, '1');
    expect(app.rows()).toEqual(['nothing', 'keys: cancel']);
    await app.press(esc, 60);
    expect(said).toEqual(['cancelled']);
    await app.stop();
    const off = await open(<One say={say} options={cities.map(city => ({...city, disabled: true}))} />);
    await off.press(enter);
    expect(said).toEqual(['cancelled']);
    await off.stop();
  });

  test('a choice the app refuses stays open and says why', async () => {
    const {said, say} = listen();
    const app = await open(<One say={say} validate={value => (value === 'delhi' ? 'Full right now' : undefined)} />);
    await app.press(enter);
    expect(app.text()).toContain('wrong: Full right now');
    await app.press(down);
    expect(app.text()).not.toContain('wrong');
    await app.press(300, enter);
    expect(said).toEqual(['sent:berlin']);
    await app.stop();
  });
});

describe.concurrent('searching a list', () => {
  test('typing finds, the best match first, and letters are never keys', async () => {
    const {said, say} = listen();
    const app = await open(<One say={say} filter />);
    await app.press('l', 'i');
    expect(app.rows()).toEqual(['search li', '❯Lima', '-Berlin']);
    await app.press(ctrl('n'));
    expect(pointer(app)).toBe('Berlin');
    await app.press(ctrl('p'), enter);
    expect(said).toEqual(['sent:lima']);
    await app.stop();
  });

  test('a search and Enter in one go never pick from the old list', async () => {
    const {said, say} = listen();
    const app = await open(<One say={say} filter />);
    await app.press(`seo${enter}`);
    expect(said).toEqual(['sent:seoul']);
    await app.stop();
  });

  test('no result: Enter does nothing. Esc clears the search first, and cancels then', async () => {
    const {said, say} = listen();
    const app = await open(<><One say={say} filter onCancel={() => say('cancelled')} /><Hints /></>);
    await app.press('xyz', enter);
    expect(app.rows()).toEqual(['search xyz', 'nothing', 'keys: clear']);
    await app.press(esc, 60);
    expect(said).toEqual([]);
    expect(app.text()).toContain('❯Delhi');
    expect(app.text()).toContain('keys: choose, confirm, cancel');
    await app.press(esc, 60);
    expect(said).toEqual(['cancelled']);
    await app.stop();
  });

  test('a search of your own', async () => {
    const {say} = listen();
    const app = await open(<One say={say} filter={(option, query) => option.label.endsWith(query)} />);
    await app.press('o');
    expect(app.rows()).toEqual(['search o', '❯Oslo', '-Quito']);
    await app.stop();
  });

  test('nothing can be picked while the list is still coming', async () => {
    const {said, say} = listen();
    const app = await open(<One say={say} filter loading />);
    await app.press(enter);
    expect(said).toEqual([]);
    await app.stop();
  });
});

describe.concurrent('several of a list', () => {
  test('space marks one, a marks all and then none, Enter sends them in the order of the list', async () => {
    const {said, say} = listen();
    const app = await open(<><Many say={say} /><Hints /></>);
    await app.press(down, down, ' ', up, ' ');
    expect(app.rows()).toEqual(['-[ ]Delhi', '❯[x]Berlin', '-[x]Lagos', '-[ ]Lima', 'keys: choose, mark, all, confirm']);
    await app.press('a');
    expect(app.rows().filter(row => row.includes('[x]'))).toHaveLength(4);
    await app.press('a');
    expect(app.text()).not.toContain('[x]');
    await app.press('2', ' ', '1', ' ', enter);
    expect(said).toEqual(['sent:delhi+berlin']);
    expect(app.rows()[0]).toBe('done Delhi, Berlin');
    await app.stop();
  });

  test('says when a limit is reached, in both directions', async () => {
    const {said, say} = listen();
    const app = await open(<Many say={say} min={1} max={2} />);
    await app.press(enter);
    expect(app.text()).toContain('wrong: Choose at least 1');
    await app.press(' ');
    expect(app.text()).not.toContain('wrong');
    await app.press(down, ' ', down, ' ');
    expect(app.rows()).toEqual(['-[x]Delhi', '-[x]Berlin', '❯[ ]Lagos', '-[ ]Lima', 'wrong: At most 2. Take one away first']);
    await app.press('a');
    expect(app.rows().filter(row => row.includes('[x]'))).toHaveLength(2);
    await app.press(up, ' ');
    expect(app.text()).not.toContain('wrong');
    await app.press(enter);
    expect(said).toEqual(['sent:delhi']);
    await app.stop();
  });

  test('one that is always on stays on, and one that has gone no longer counts', async () => {
    const {said, say} = listen();
    const all = cities.slice(0, 4).map((city, i) => ({...city, disabled: i === 0}));
    const always = await open(<Many say={say} options={all} defaultValue={['delhi']} />);
    await always.press(' ', enter);
    expect(said).toEqual(['sent:delhi+berlin']);
    await always.stop();
    function Shrinks() {
      const [options, setOptions] = useState(cities.slice(0, 3));
      useKeys([{keys: ['x'], command: 'x'}], () => setOptions(cities.slice(0, 2)));
      return <Many say={say} options={options} defaultValue={['berlin', 'lagos']} max={2} />;
    }
    const app = await open(<Shrinks />);
    await app.press('x', ' ', enter);
    expect(said.at(-1)).toBe('sent:delhi+berlin');
    await app.stop();
  });

  test('what is off is never marked, and an app can keep the value', async () => {
    const {said, say} = listen();
    function Kept() {
      const [value, setValue] = useState(['lima']);
      return <Many say={say} options={cities.slice(0, 4).map((city, i) => ({...city, disabled: i === 1}))} value={value} onChange={next => (say(next.join('+')), setValue(next))} />;
    }
    const app = await open(<Kept />);
    expect(app.rows().at(-1)).toBe('-[x]Lima');
    await app.press('a');
    expect(said).toEqual(['delhi+lagos+lima']);
    await app.press(`${down} `);
    expect(said).toEqual(['delhi+lagos+lima', 'delhi+lima']);
    await app.stop();
  });
});

// One after the other: a process has one exit code.
describe('lists in a log', () => {
  test('one of a list: what there is to choose, then the choice', async () => {
    const {said, say} = listen();
    const {out, err, code} = await runAsLog(<One say={say} options={cities.slice(0, 3)} defaultValue="berlin" />);
    expect(out).toBe('');
    expect(err).toBe('City\n  1. Delhi\n  2. Berlin\n  3. Lagos\nCity: Berlin\n');
    expect(code).toBeUndefined();
    expect(said).toEqual(['sent:berlin']);
  });

  test('without a choice it names the option', async () => {
    const {say} = listen();
    const {err, code} = await runAsLog(<One say={say} options={cities.slice(0, 2)} flag="--city" />);
    expect(err).toBe('City\n  1. Delhi (delhi)\n  2. Berlin (berlin)\n[waiting] City needs an answer. Run this in a terminal, or pass --city.\n');
    expect(code).toBe(1);
  });

  test('a choice that is not on the list is never sent', async () => {
    const {said, say} = listen();
    const {err, code} = await runAsLog(<One say={say} filter value="atlantis" flag="--city" />);
    expect(err).toBe('[error] City: "atlantis" is not one of the choices\n');
    expect(code).toBe(1);
    expect(said).toEqual([]);
  });

  test('several: the chosen ones with commas', async () => {
    const {said, say} = listen();
    const {err} = await runAsLog(<Many say={say} defaultValue={['lima', 'delhi']} />);
    expect(err).toBe('Cities: Delhi, Lima\n');
    expect(said).toEqual(['sent:delhi+lima']);
  });
});
