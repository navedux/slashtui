import {Text} from 'ink';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {matchCommands, usePrompt, type Command, type Mention, type PromptOptions} from '../src/input/prompt.js';
import {useHints} from '../src/keys/hooks.js';
import {keys, open} from './app.js';

function Prompt({say, onSubmit, ...options}: Partial<PromptOptions> & {say(line: string): void}) {
  const prompt = usePrompt({
    width: 30,
    onSubmit(message) {
      say(`sent:${message.text}${message.mentions.map(({id}) => ` <${id}>`).join('')}`);
      onSubmit?.(message);
    },
    onInterrupt: () => say('stopped'),
    ...options,
  });
  const hints = useHints();
  const {caret, rows, menu, queue, mode, leaving} = prompt;
  return (
    <>
      {queue.map(({text}, i) => <Text key={i}>queued: {text}</Text>)}
      {rows.map((row, y) => <Text key={y}>{caret?.y === y ? `${row.slice(0, caret.x).padEnd(caret.x)}|${row.slice(caret.x)}` : row || '.'}</Text>)}
      {menu && <Text>{menu.kind}{menu.loading ? ' loading' : ''}: {menu.items.map(({name, focused}) => (focused ? `[${name}]` : name)).join(' ') || 'nothing'}</Text>}
      {mode && <Text>mode: {mode.label}</Text>}
      {leaving && <Text>once more to leave</Text>}
      <Text>{hints.map(({keys: [key], label}) => `${key} ${label}`).join(', ')}</Text>
    </>
  );
}

const start = async (options: Partial<PromptOptions> = {}) => {
  const said: string[] = [];
  const app = await open(<Prompt say={line => said.push(line)} {...options} />);
  return {...app, said};
};

describe.concurrent('writing', () => {
  test('Enter sends and empties, blank text is not sent', async () => {
    const app = await start();
    await app.press(keys.enter, ' ', keys.enter, 'fix the test ', keys.enter);
    expect(app.said).toEqual(['sent:fix the test']);
    expect(app.rows()[0]).toBe('|');
    await app.stop();
  });

  test.each([
    ['option and Enter', [keys.altEnter]],
    ['ctrl+j', ['\n']],
    ['shift and Enter, where the terminal tells', ['\x1b[13;2u']],
    ['a backslash, then Enter', ['\\', keys.enter]],
  ])('a new line with %s', async (_name, lineBreak) => {
    const app = await start();
    await app.press('one', ...lineBreak, 'two', keys.enter);
    expect(app.said).toEqual(['sent:one\ntwo']);
    await app.stop();
  });

  test('a paste keeps its line breaks and its tabs, and sends nothing by itself', async () => {
    const app = await start();
    await app.press(keys.paste('if x:\r\n\tgo\r\n'));
    expect(app.rows().slice(0, 3)).toEqual(['if x:', '    go', '|']);
    expect(app.said).toEqual([]);
    await app.press(keys.enter);
    expect(app.said).toEqual(['sent:if x:\n\tgo']);
    await app.stop();
  });

  test('a long paste is one mark on screen, one Backspace away, and sent whole', async () => {
    const long = Array.from({length: 42}, (_, i) => `row ${i}`).join('\n');
    const app = await start();
    await app.press('see ', keys.paste(long), ' now', keys.backspace.repeat(4), keys.backspace);
    expect(app.rows()[0]).toBe('see |');
    await app.press(keys.paste(long));
    expect(app.rows()[0]).toBe('see [Pasted 42 lines]|');
    await app.press(keys.enter);
    expect(app.said).toEqual([`sent:see ${long}`]);
    await app.stop();
  });

  test('ten lines are still shown as they are', async () => {
    const app = await start({maxRows: 20});
    await app.press(keys.paste(Array.from({length: 10}, (_, i) => `row ${i}`).join('\n')));
    expect(app.rows()[9]).toBe('row 9|');
    await app.stop();
  });

  test('a long draft scrolls inside, and the cursor stays in view', async () => {
    const app = await start({maxRows: 3});
    await app.press(keys.paste('a\nb\nc\nd\ne'));
    expect(app.rows().slice(0, 3)).toEqual(['c', 'd', 'e|']);
    await app.press(keys.up, keys.up);
    expect(app.rows().slice(0, 3)).toEqual(['c|', 'd', 'e']);
    await app.press(keys.up);
    expect(app.rows().slice(0, 3)).toEqual(['b|', 'c', 'd']);
    await app.stop();
  });

  test('esc never deletes a draft', async () => {
    const app = await start();
    await app.press('half a thought', keys.esc, 50);
    expect(app.rows()[0]).toBe('half a thought|');
    await app.stop();
  });

  test('the app can hold the text', async () => {
    const changes: string[] = [];
    const said: string[] = [];
    function Held() {
      const [value, setValue] = useState('start');
      return <Prompt say={line => said.push(line)} value={value} onChange={next => (changes.push(next), setValue(next.toUpperCase()))} />;
    }
    const app = await open(<Held />);
    await app.press(' ab', keys.enter);
    expect(changes).toEqual(['start ab', '']);
    expect(said).toEqual(['sent:START AB']);
    await app.stop();
  });
});

describe.concurrent('earlier messages', () => {
  test('up goes back, down returns to the draft', async () => {
    const app = await start({history: ['older', 'newer']});
    await app.press('draft', keys.up);
    expect(app.rows()[0]).toBe('newer|');
    await app.press(keys.up, keys.up);
    expect(app.rows()[0]).toBe('older|');
    await app.press(keys.down, keys.down);
    expect(app.rows()[0]).toBe('draft|');
    await app.stop();
  });

  test('messages sent now are in there too, and a draft left behind is never lost', async () => {
    const app = await start({history: ['older']});
    await app.press('one', keys.enter, 'left behind', keys.up, keys.up, '!', keys.enter);
    expect(app.said).toEqual(['sent:one', 'sent:older!']);
    await app.press(keys.up, keys.up);
    expect(app.rows()[0]).toBe('left behind|');
    await app.stop();
  });

  test('sending an earlier message again, or clearing it, keeps the draft within reach', async () => {
    for (const next of [keys.enter, keys.ctrl('c')]) {
      const app = await start({history: ['older']});
      await app.press('my long draft', keys.up, next);
      expect(app.rows()[0]).toBe('|');
      await app.press(keys.up);
      if (next === keys.enter) await app.press(keys.up); // first the one that was sent
      expect(app.rows()[0]).toBe('my long draft|');
      await app.stop();
    }
  });

  test('up moves inside the draft first', async () => {
    const app = await start({history: ['older']});
    await app.press('one', '\n', 'two', keys.up);
    expect(app.rows().slice(0, 2)).toEqual(['one|', 'two']);
    await app.press(keys.up);
    expect(app.rows()[0]).toBe('older|');
    await app.stop();
  });
});

const commands: Command[] = [
  {id: 'review', label: 'Check the changes'},
  {id: 'resume', label: 'Go back to a session', keywords: ['continue']},
  {id: 'off', label: 'Not now', disabled: true},
  {id: 'clear', label: 'Clear this conversation'},
];

test('commands: names that start with it, then names that contain it, then other words', () => {
  const ids = (query: string) => matchCommands(commands, query).map(({id}) => id);
  expect(ids('re')).toEqual(['review', 'resume']);
  expect(ids('')).toEqual(['review', 'resume', 'clear']);
  expect(ids('cont')).toEqual(['resume']);
  expect(ids('zzz')).toEqual([]);
});

describe.concurrent('menus', () => {
  test('typing filters, the arrows choose, Enter sends the command', async () => {
    const app = await start({commands});
    expect(app.rows().at(-1)).toBe('/ commands');
    await app.press('/re');
    expect(app.rows().slice(1)).toEqual(['commands: [/review] /resume', 'up choose, tab complete, enter run, esc close']);
    await app.press(keys.down, keys.enter);
    expect(app.said).toEqual(['sent:/resume']);
    await app.stop();
  });

  test('typing and Enter in one go still runs the right one', async () => {
    const app = await start({commands});
    await app.press('/res\r');
    expect(app.said).toEqual(['sent:/resume']);
    await app.stop();
  });

  test('a command that runs something isn\'t sent', async () => {
    const ran: string[] = [];
    const app = await start({commands: [{id: 'clear', label: 'Clear', run: () => ran.push('clear')}]});
    await app.press('/c', keys.enter);
    expect([ran, app.said, app.rows()[0]]).toEqual([['clear'], [], '|']);
    await app.stop();
  });

  test('tab completes, and what follows is still one message', async () => {
    const app = await start({commands});
    await app.press('/rev', keys.tab, 'src/pay', keys.enter);
    expect(app.said).toEqual(['sent:/review src/pay']);
    await app.stop();
  });

  test('a slash in front of something that was written loses none of it', async () => {
    const said: string[] = [];
    const app = await start({commands: [{id: 'clear', label: 'Clear', run: () => void said.push('cleared')}, {id: 'review', label: 'Review'}]});
    await app.press('fix the bug', keys.home, '/cl', keys.enter);
    expect(said).toEqual(['cleared']);
    expect(app.rows()[0]).toBe('|fix the bug');
    // One that is sent as a message takes the rest along, once someone says so.
    await app.press('/re', keys.enter);
    expect(app.said).toEqual([]);
    expect(app.rows()[0]).toBe('/review |fix the bug');
    await app.press(100, keys.enter);
    expect(app.said).toEqual(['sent:/review fix the bug']);
    await app.stop();
  });

  test('a file name with a line break or a code in it is one plain line', async () => {
    const app = await start({mentions: () => [{id: 'raw', label: 'a\x1b[2J\nb.ts'}]});
    await app.press('@', 60);
    expect(app.rows()[1]).toBe('mentions: [a b.ts]');
    await app.press(keys.enter, 100, keys.enter);
    expect(app.said).toEqual(['sent:@a b.ts <raw>']);
    await app.stop();
  });

  test('esc closes it and keeps the text, a path is just a message', async () => {
    const app = await start({commands});
    await app.press('/re', keys.esc, 50);
    expect(app.rows()[0]).toBe('/re|');
    expect(app.rows().join()).not.toContain('commands:');
    await app.press(keys.ctrl('u'), '/usr/bin', keys.enter);
    expect(app.said).toEqual(['sent:/usr/bin']);
    await app.stop();
  });

  test('files: only the newest answer counts, and a picked file goes along', async () => {
    const waiting = new Map<string, (found: Mention[]) => void>();
    const app = await start({
      mentions: query =>
        new Promise(found => {
          waiting.set(query, found);
        }),
    });
    await app.press('look at @c', 'h');
    waiting.get('ch')!([{id: 'src/charge.ts', label: 'src/charge.ts'}]);
    waiting.get('c')!([{id: 'wrong', label: 'wrong'}]);
    await app.press(40);
    expect(app.rows()[1]).toBe('mentions: [src/charge.ts]');
    await app.press(keys.enter, 'please', keys.enter);
    expect(app.said).toEqual(['sent:look at @src/charge.ts please <src/charge.ts>']);
    await app.stop();
  });
});

function Working({say, sendsLater = false}: {say(line: string): void; sendsLater?: boolean}) {
  const [busy, setBusy] = useState(true);
  finish = () => setBusy(false);
  return <Prompt say={say} busy={busy} onSubmit={() => (sendsLater ? undefined : setBusy(true))} onInterrupt={() => (say('stopped'), setBusy(false))} />;
}
let finish: () => void = () => {};

describe('while the agent works', () => {
  test('messages wait, and go out one at a time', async () => {
    const said: string[] = [];
    const app = await open(<Working say={line => said.push(line)} />);
    await app.press('first', keys.enter, 'second', keys.enter);
    expect(app.rows().slice(0, 3)).toEqual(['queued: first', 'queued: second', '|']);
    expect(said).toEqual([]);
    finish();
    await app.press(150);
    expect(said).toEqual(['sent:first']);
    expect(app.rows()[0]).toBe('queued: second');
    finish();
    await app.press(150);
    expect(said).toEqual(['sent:first', 'sent:second']);
    await app.stop();
  });

  test('up on an empty prompt takes the last one back', async () => {
    const said: string[] = [];
    const app = await open(<Working say={line => said.push(line)} />);
    await app.press('first', keys.enter, 'second', keys.enter, keys.up);
    expect(app.rows().slice(0, 2)).toEqual(['queued: first', 'second|']);
    await app.stop();
  });

  test('esc stops it. Nothing is sent by itself, the queue comes back as a draft', async () => {
    const said: string[] = [];
    const app = await open(<Working say={line => said.push(line)} />);
    await app.press('first', keys.enter, 'half', keys.esc, 200);
    expect(said).toEqual(['stopped']);
    expect(app.rows().slice(0, 3)).toEqual(['first', '.', 'half|'].map(row => row));
    await app.stop();
  });
});

describe('ctrl+c and ctrl+d', () => {
  test('stop, then clear, then ask once more, then leave', async () => {
    const before = process.exitCode;
    const said: string[] = [];
    const app = await open(<Working say={line => said.push(line)} />);
    await app.press('draft', keys.ctrl('c'));
    expect([said, app.rows()[0]]).toEqual([['stopped'], 'draft|']);
    await app.press(keys.ctrl('c'));
    expect(app.rows()[0]).toBe('|');
    await app.press(keys.ctrl('c'));
    expect(app.rows()).toContain('once more to leave');
    await app.press(2100);
    expect(app.rows()).not.toContain('once more to leave');
    await app.press(keys.up);
    expect(app.rows()[0]).toBe('draft|'); // cleared, not lost
    await app.press(keys.ctrl('c'), keys.ctrl('c'), keys.ctrl('c'), 50);
    expect([app.ended(), process.exitCode]).toEqual([true, 130]);
    process.exitCode = before;
  });

  test('ctrl+d leaves only when the prompt is empty', async () => {
    const before = process.exitCode;
    const app = await start();
    await app.press('a', keys.ctrl('d'), 50);
    expect(app.ended()).toBe(false);
    await app.press(keys.backspace, keys.ctrl('d'), 50);
    expect([app.ended(), process.exitCode]).toEqual([true, 0]);
    process.exitCode = before;
  });
});

test('modes go around with shift+tab', async () => {
  const picked: string[] = [];
  const app = await start({modes: [{id: 'ask', label: 'Ask'}, {id: 'auto', label: 'Auto'}], onModeChange: id => picked.push(id)});
  await app.press(keys.shiftTab, keys.shiftTab);
  expect(picked).toEqual(['auto', 'ask']);
  expect(app.rows()).toContain('mode: Ask');
  await app.stop();
});

test('disabled takes no keys', async () => {
  const app = await start({disabled: true, defaultValue: 'locked'});
  await app.press('x', keys.enter);
  expect([app.said, app.rows()[0]]).toEqual([[], 'locked']);
  await app.stop();
});
