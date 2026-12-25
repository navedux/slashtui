import {Box, Text} from 'ink';
import {useEffect, useState} from 'react';
import {describe, expect, test} from 'vitest';
import {print} from '../src/app/print.js';
import {useLog} from '../src/app/log.js';
import {useScroll} from '../src/input/scroll.js';
import {useTree, type TreeNode, type TreeOptions} from '../src/input/tree.js';
import {useHints} from '../src/keys/hooks.js';
import {keys, open, runAsLog} from './app.js';

type Say = (line: string) => void;
const nodes: TreeNode[] = [
  {id: 'src', label: 'src', children: [
    {id: 'pay', label: 'pay', children: [{id: 'charge', label: 'charge.ts'}, {id: 'refund', label: 'refund.ts'}]},
    {id: 'index', label: 'index.ts'},
  ]},
  {id: 'empty', label: 'empty', children: []},
  {id: 'readme', label: 'README.md'},
];
const listen = () => {
  const said: string[] = [];
  return {said, say: (line: string) => void said.push(line)};
};
const {enter, up, down, left, right, end, home, pageDown, pageUp} = keys;

function Files({say, ...more}: Partial<TreeOptions> & {say: Say}) {
  const tree = useTree({nodes, onSelect: ({id}) => say(`picked:${id}`), onToggle: (id, isOpen) => say(`${isOpen ? 'open' : 'close'}:${id}`), ...more});
  const hints = useHints();
  return (
    <Box flexDirection="column">
      {tree.rows.map(({node, depth, open: isOpen, focused}) => (
        <Text key={node.id}>{focused ? '❯' : ' '}{'  '.repeat(depth)}{isOpen === undefined ? '' : isOpen ? 'v ' : '> '}{node.label}</Text>
      ))}
      <Text>keys: {hints.map(({label}) => label).join(', ')}</Text>
    </Box>
  );
}
const rows = (app: {rows(): string[]}) => app.rows().slice(0, -1);

describe.concurrent('a tree', () => {
  test('opens and closes with the arrows, and left goes up to the parent', async () => {
    const {said, say} = listen();
    const app = await open(<Files say={say} />);
    expect(app.rows()).toEqual(['❯> src', ' v empty', ' README.md', 'keys: choose, open, confirm']);
    await app.press(right);
    expect(rows(app)).toEqual(['❯v src', '   > pay', '   index.ts', ' v empty', ' README.md']);
    await app.press(right, right, right);
    expect(rows(app)[2]).toBe('❯    charge.ts');
    await app.press(enter, left);
    expect(rows(app)[1]).toBe('❯  v pay');
    await app.press(left);
    expect(rows(app)[1]).toBe('❯  > pay');
    await app.press(left, left);
    expect(rows(app)).toEqual(['❯> src', ' v empty', ' README.md']);
    expect(said).toEqual(['open:src', 'open:pay', 'picked:charge', 'close:pay', 'close:src']);
    await app.stop();
  });

  test('two quick keys both count', async () => {
    const {said, say} = listen();
    const app = await open(<Files say={say} />);
    await app.press(`${right}${right}${right}${right}${enter}`);
    expect(said.at(-1)).toBe('picked:charge');
    await app.stop();
  });

  test('without onSelect, Enter opens and closes', async () => {
    const {said, say} = listen();
    const app = await open(<Files say={say} onSelect={undefined} />);
    await app.press(enter, 150, enter);
    expect(said).toEqual(['open:src', 'close:src']);
    await app.stop();
  });

  test('an app can keep what is open and what is chosen', async () => {
    const {said, say} = listen();
    function Kept() {
      const [opened, setOpened] = useState<string[]>(['src']);
      const [chosen, setChosen] = useState('index');
      return (
        <Files
          say={say}
          expandedIds={opened}
          selectedId={chosen}
          onChange={id => (say(`at:${id}`), setChosen(id))}
          onToggle={(id, isOpen) => setOpened(all => (isOpen ? [...all, id] : all.filter(other => other !== id)))}
        />
      );
    }
    const app = await open(<Kept />);
    expect(rows(app)[2]).toBe('❯  index.ts');
    await app.press(up, right, down, enter);
    expect(said).toEqual(['at:pay', 'at:charge', 'picked:charge']);
    await app.stop();
  });

  test('closing a folder around the pointer puts the pointer on it', async () => {
    const {say} = listen();
    let setOpened: (ids: string[]) => void = () => {};
    function Closing() {
      const [opened, set] = useState<string[]>(['src', 'pay']);
      useEffect(() => {
        setOpened = set;
      }, []);
      return <Files say={say} expandedIds={opened} />;
    }
    const app = await open(<Closing />);
    await app.press(down, down, down);
    expect(rows(app)[3]).toBe('❯    refund.ts');
    setOpened(['src']);
    await app.settle();
    expect(rows(app)[1]).toBe('❯  > pay');
    await app.stop();
  });

  test('without anything to do it takes no keys, and shows all of it', async () => {
    const app = await open(<Files say={() => {}} onSelect={undefined} onToggle={undefined} />);
    expect(app.rows()).toEqual([' v src', '   v pay', '     charge.ts', '     refund.ts', '   index.ts', ' v empty', ' README.md', 'keys:']);
    await app.press(down);
    expect(app.text()).not.toContain('❯');
    await app.stop();
  });
});

function Lines({count = 30, height = 5, follow = false}: {count?: number; height?: number; follow?: boolean}) {
  const view = useScroll({length: count, height, follow});
  const hints = useHints();
  return (
    <Box flexDirection="column">
      <Text>{view.from}-{view.to}{view.following ? ' following' : ''}</Text>
      <Text>keys: {hints.map(({label}) => label).join(', ')}</Text>
    </Box>
  );
}

describe.concurrent('a window onto something long', () => {
  test('scrolls with every key it promises', async () => {
    const app = await open(<Lines />);
    const seen: string[] = [];
    for (const key of [down, 'j', up, 'k', pageDown, ' ', pageUp, 'G', 'g', end, home]) {
      await app.press(key);
      seen.push(app.rows()[0]!);
    }
    expect(seen).toEqual(['1-6', '2-7', '1-6', '0-5', '4-9', '8-13', '4-9', '25-30', '0-5', '25-30', '0-5']);
    await app.stop();
  });

  test('stays at the end while lines arrive, until someone looks back, and f follows again', async () => {
    let add: () => void = () => {};
    function Growing() {
      const [count, setCount] = useState(30);
      useEffect(() => {
        add = () => setCount(before => before + 10);
      }, []);
      return <Lines count={count} follow />;
    }
    const app = await open(<Growing />);
    expect(app.rows()).toEqual(['25-30 following', 'keys: scroll']);
    add();
    await app.settle();
    expect(app.rows()[0]).toBe('35-40 following');
    await app.press(up);
    add();
    await app.settle();
    expect(app.rows()).toEqual(['34-39', 'keys: scroll, follow']);
    await app.press('f');
    expect(app.rows()[0]).toBe('45-50 following');
    await app.stop();
  });

  test('what fits takes no keys', async () => {
    const app = await open(<Lines count={3} />);
    expect(app.rows()).toEqual(['0-3', 'keys:']);
    await app.stop();
  });
});

describe('printing something once', () => {
  function Long({count}: {count: number}) {
    const isLines = useLog({to: 'stdout', text: `${count} rows`});
    return isLines ? null : Array.from({length: count}, (_, i) => <Text key={i}>row {i}</Text>);
  }

  test('in a terminal all of it is there, also when it is longer than the window', async () => {
    const app = await open(<print.Page><Long count={60} /></print.Page>);
    await app.settle(200);
    expect(app.ended()).toBe(true);
    const text = app.text();
    expect(text).toContain('row 0\n');
    expect(text).toContain('row 59');
    expect(text.match(/row 30/g)).toHaveLength(1);
    await app.stop();
  });

  test('in a log it says its lines and leaves', async () => {
    const started = Date.now();
    const {out, code} = await runAsLog(<print.Page><Long count={60} /></print.Page>, {ms: 3000});
    expect(out).toBe('60 rows\n');
    expect(code).toBeUndefined();
    expect(Date.now() - started).toBeLessThan(2000);
  });
});
