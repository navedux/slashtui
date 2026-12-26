import {useHints} from '@slashtui/core';
import {keys, openApp, runAsLog, type OpenOptions} from '@slashtui/core/testing';
import {useState} from 'react';
import {describe, expect, test} from 'vitest';
import {after, before, noop} from '../states/kit.js';
import {DiffApproval} from '../ui/diff-approval.js';
import {PermissionCard, type PermissionCardProps} from '../ui/permission-card.js';
import {PromptBox} from '../ui/prompt-box.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {pointed} from './pointed.js';

process.setMaxListeners(0);

/** Cards ignore Enter, Esc and the arrows until nobody has pressed a key for a moment. */
const calm = 750;

type Card = Partial<PermissionCardProps> & {kind?: 'edit' | 'command'; id?: string};

/** A screen that asks a few things, next to a prompt. It writes down what was answered and what was sent. */
async function ask(cards: Card[], options: OpenOptions & {prompt?: boolean} = {}) {
  const {prompt = true, ...open} = options;
  const answers: string[] = [];
  const sent: string[] = [];
  function App() {
    const [left, setLeft] = useState(cards.map((card, i) => ({id: String(i), ...card})));
    const answer = (id: string) => (value: string, why?: string) => {
      answers.push(why ? `${value}: ${why}` : value);
      setLeft(now => now.filter(card => card.id !== id));
    };
    return (
      <>
        {left.map(({id, kind = 'command', ...props}) =>
          kind === 'edit'
            ? <DiffApproval key={id} filename="src/pay/charge.ts" before={before} after={after} rule="edits in src/pay" onDecision={answer(id)} />
            : <PermissionCard key={id} title="Run this command?" action="pnpm test charge" {...props} onDecision={answer(id)} />,
        )}
        {prompt && <PromptBox onSubmit={({text}) => void sent.push(text)} />}
        <TokenStatusBar hints={useHints()} model="atlas-2" />
      </>
    );
  }
  const app = await openApp(<App />, open);
  return {...app, seen: () => pointed(app), answers, sent};
}

describe.concurrent('rules for approvals, on the real cards', () => {
  test.concurrent('1. Enter takes the choice with the pointer, arrows move it, Esc says no. High risk starts on "no"', async () => {
    const app = await ask([{}, {}, {}, {risk: 'high', rule: 'pnpm test'}]);
    expect(app.seen()).toContain('❯ Allow once');
    await app.press(calm, keys.enter);
    await app.press(calm, keys.esc);
    await app.press(calm, keys.right, keys.enter); // to "Deny", which opens a line
    await app.press(calm, keys.enter);
    expect(app.answers).toEqual(['once', 'deny', 'deny']);
    expect(app.seen()).toContain('❯ Deny');
    expect(app.seen()).not.toMatch(/session|Always/);
    await app.press(calm, keys.left, keys.enter);
    expect(app.answers).toEqual(['once', 'deny', 'deny', 'once']);
    await app.stop();
  });

  test.concurrent('2. Letters and numbers never answer. They go to the prompt, and the card steps back', async () => {
    const app = await ask([{}, {kind: 'edit'}]);
    for (const letter of ['y', 'n', '1', ' ', 'a']) await app.press(calm, letter);
    expect(app.answers).toEqual([]);
    expect(app.seen()).toContain('❯ yn1 a');
    expect(app.seen()).toContain('Run this command?');
    expect(app.seen()).toContain('tab to answer');
    await app.press(calm, keys.enter);
    expect([app.sent, app.answers]).toEqual([['yn1 a'], []]);
    await app.stop();
  });

  test.concurrent('3. A card waits while a draft is there, and gives it back whole', async () => {
    const app = await ask([{}]);
    await app.press('half a sentence', calm + 200);
    expect(app.seen()).toContain('○ Run this command?');
    expect(app.rows().filter(row => row.includes('╭'))).toHaveLength(1); // only the prompt has a frame
    await app.press(keys.tab, calm);
    expect(app.seen()).toContain('❯ Allow once');
    await app.press(keys.enter);
    expect(app.answers).toEqual(['once']);
    expect(app.seen()).toContain('❯ half a sentence');
    await app.stop();
  });

  test.concurrent('4. An Enter that is held, or pressed twice, never answers the next card', async () => {
    const app = await ask([{}, {}]);
    // A keyboard waits a moment, and then repeats it fast.
    await app.press(calm, keys.enter, 400, keys.enter.repeat(12));
    expect(app.answers).toEqual(['once']);
    await app.press(calm, keys.enter);
    expect(app.answers).toEqual(['once', 'once']);
    await app.stop();
  });

  test.concurrent('5. A lasting yes says exactly what it covers. Without words for that it is not offered', async () => {
    const app = await ask([{rule: 'pnpm test'}, {}, {kind: 'edit'}]);
    expect(app.seen()).toContain('Allow pnpm test for this session');
    expect(app.seen()).toContain('Always allow pnpm test');
    await app.press(calm, keys.esc);
    expect(app.seen()).not.toMatch(/session|Always/);
    await app.press(calm, keys.esc);
    expect(app.seen()).toContain('Always allow edits in src/pay');
    await app.stop();
  });

  test.concurrent('6. A command shows whole, with what hides in it. A diff says how much is out of view', async () => {
    const hidden = `echo ${'long '.repeat(40)}; rm -rf ~\u202e/tmp\u200b #\u001b[8m quiet`;
    const app = await ask([{action: hidden}, {kind: 'edit'}], {size: [80, 14]});
    const flat = app.seen().replaceAll(/[│\s]+/g, ' ');
    expect(flat).toContain('rm -rf ~');
    expect(flat).toMatch(/quiet/);
    expect(flat.match(/long/g)).toHaveLength(40);
    expect(app.seen()).not.toMatch(/[\u202e\u200b]/);
    await app.press(calm, keys.esc);
    expect(app.seen()).toMatch(/\d more lines/);
    await app.press(calm, keys.enter); // a diff can be approved before its end
    expect(app.answers).toEqual(['deny', 'approve']);
    await app.stop();
  });

  test.concurrent('7. Up and Down scroll first. Stacked choices come after that', async () => {
    const action = Array.from({length: 12}, (_, i) => `echo line-${i}`).join('\n');
    const app = await ask([{action, rule: 'echo'}], {size: [60, 18]});
    expect(app.seen()).toContain('❯ Allow once');
    let presses = 0;
    await app.press(calm);
    while (!app.seen().includes('line-11') && presses < 20) {
      await app.press(keys.down);
      presses++;
      expect(app.seen()).toContain('❯ Allow once');
    }
    expect(presses).toBeGreaterThan(1);
    await app.press(keys.down);
    expect(app.seen()).toContain('❯ Allow echo for this session');
    await app.stop();
  });

  test.concurrent('8. "No" asks what to do instead. Enter on an empty line skips it, Esc says no at once', async () => {
    const app = await ask([{kind: 'edit'}, {kind: 'edit'}, {kind: 'edit'}]);
    await app.press(calm, keys.right, keys.enter);
    expect(app.seen()).toContain('What should it do instead?');
    await app.press('use a loop, y?', keys.enter);
    expect(app.answers).toEqual(['reject: use a loop, y?']);
    await app.press(calm, keys.right, keys.enter, calm, keys.enter);
    await app.press(calm, keys.esc);
    expect(app.answers.slice(1)).toEqual(['reject', 'reject']);
    await app.stop();
  });

  test.concurrent('9. Several come one at a time, and the title says how many', async () => {
    const app = await ask([{}, {kind: 'edit'}, {risk: 'high'}]);
    expect(app.seen()).toContain('1 of 3');
    await app.press(calm, keys.enter);
    expect(app.seen()).toContain('1 of 2');
    expect(app.seen()).toContain('Edit src/pay/charge.ts');
    await app.stop();
  });

  test.concurrent('10. Leaving without an answer is never a yes', async () => {
    const app = await ask([{}, {kind: 'edit'}], {prompt: false});
    await app.press(calm, keys.ctrl('c'), 100);
    expect(app.ended()).toBe(true);
    expect(app.answers).toEqual([]);
  });
});

test.each([
  ['a command', <PermissionCard key="a" title="Run this command?" action="pnpm test" flag="--yes" onDecision={value => { throw new Error(value); }} />],
  ['an edit', <DiffApproval key="b" filename="a.ts" before="a" after="b" flag="--yes" onDecision={value => { throw new Error(value); }} />],
])('10. In a log %s gets no answer: it stops and names the option', async (_name, app) => {
  const {out, err, code} = await runAsLog(app);
  expect(out).toBe('');
  expect(err).toContain('[waiting] Needs a decision. Run this in a terminal, or pass --yes.');
  expect(code).toBe(1);
});

test('10. An answered card is quiet on screen', async () => {
  const app = await openApp(<PermissionCard title="Run this command?" action="pnpm test" resolved="once" onDecision={noop} />);
  expect(app.rows()).toEqual([]);
  await app.stop();
});

describe.concurrent('a patch on the card', () => {
  const one = (name: string) => `--- a/${name}\n+++ b/${name}\n@@ -1 +1 @@\n-safe\n+changed\n`;
  async function edit(patch: string) {
    const answers: string[] = [];
    const app = await openApp(<DiffApproval filename="a.ts" patch={patch} rule="edits in src" onDecision={value => void answers.push(value)} />);
    return {...app, seen: () => app.screen().join('\n'), answers};
  }

  test.concurrent('says when it is about more than one file, and names each', async () => {
    const app = await edit(one('a.ts') + one('.github/deploy.yml'));
    expect(app.seen()).toContain('  Edit 2 files');
    expect(app.seen()).toMatch(/^ {2}a\.ts$/m);
    expect(app.seen()).toMatch(/^ {2}\.github\/deploy\.yml$/m);
    await app.stop();
  });

  test.concurrent('says what happens to a file whose lines stay the same', async () => {
    const app = await edit('diff --git a/a.ts b/b.ts\nsimilarity index 100%\nrename from a.ts\nrename to b.ts\n');
    expect(app.seen()).toContain('a.ts becomes b.ts');
    await app.stop();
    const same = await openApp(<DiffApproval filename="a.ts" before="a" after="a" onDecision={noop} />);
    expect(same.screen().join('\n')).toContain('Nothing changes in this file');
    await same.stop();
  });

  test.concurrent.each(['*** Begin Patch\n*** Delete File: a.ts\n*** End Patch\n', '--- a/a.ts\n+++ b/a.ts\n@@ -1,3 +1,9 @@\n-a\n+b\n'])('that nobody can read is shown as it is, and can only be rejected: %j', async patch => {
    const app = await edit(patch);
    expect(app.seen()).toContain("This patch can't be read");
    expect(app.seen()).toContain(patch.split('\n')[1]);
    expect(app.seen()).not.toMatch(/Approve|Always/);
    await app.press(calm, keys.esc, 60);
    expect(app.answers).toEqual(['reject']);
    await app.stop();
  });
});

describe.concurrent('a card that changes under someone\'s hands', () => {
  test.concurrent('starts over when the text before it, the details or the rule are others', async () => {
    const answers: string[] = [];
    let next = () => {};
    function App() {
      const [step, set] = useState(0);
      next = () => set(now => now + 1);
      return <DiffApproval filename="a.ts" before={step === 0 ? 'a' : 'a\nb\nc'} after="z" onDecision={value => void answers.push(value)} />;
    }
    const app = await openApp(<App />);
    await app.press(calm, keys.left);
    next();
    await app.press(40, keys.enter, 40);
    expect(answers).toEqual([]);
    await app.stop();
  });

  test.concurrent('scopes say which kinds of yes there are. "No" is always one of the answers', async () => {
    const app = await ask([{risk: 'high', scopes: ['once', 'session'], rule: 'pnpm'}, {risk: 'high', scopes: ['session'], rule: 'pnpm'}]);
    expect(app.seen()).toMatch(/ {2}Allow once +❯ Deny/);
    await app.press(calm, keys.esc);
    await app.press(calm);
    expect(app.seen()).toContain('❯ Deny');
    expect(app.seen()).not.toContain('Allow');
    await app.press(keys.esc, 60);
    expect(app.answers).toEqual(['deny', 'deny']);
    await app.stop();
  });
});

test.each(['slash', 'midnight', 'catppuccin', 'nord'])('in %s an answer that has to wait is still easy to read, also where the pointer is', async name => {
  const {theme} = await import(`../themes/${name}.ts`);
  const action = Array.from({length: 40}, (_, i) => `echo ${i}`).join('\n');
  const app = await openApp(<PermissionCard title="Run this command?" action={action} onDecision={noop} />, {color: 'truecolor', theme});
  const row = app.screen().findIndex(line => line.includes('Allow once'));
  const cell = app.emulator.buffer.active.getLine(row)!.getCell(app.screen()[row]!.indexOf('Allow once'))!;
  /** How bright a colour is, the way WCAG counts it. */
  const light = (color: number) => [16, 8, 0].map(shift => ((color >> shift) & 255) / 255).map(part => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4)).reduce((sum, part, i) => sum + part * [0.2126, 0.7152, 0.0722][i]!, 0.05);
  const [low, high] = [light(cell.getFgColor()), light(cell.getBgColor())].toSorted((a, b) => a - b);
  await app.stop();
  expect(high! / low!).toBeGreaterThan(3);
});
