// slashtui agent-turn 0.1.0 https://slashui.dev/docs/agent-turn
// A pretend agent, so the screen has something to show. Put your own agent here:
// keep what useAgent() returns, and nothing in agent-turn.tsx has to change.
import type {PromptMessage} from '@slashtui/core';
import {useEffect, useRef, useState} from 'react';
import type {PlanStep} from '../ui/plan-list.js';
import type {ToolCall} from '../ui/tool-call-tree.js';
import type {TranscriptEntry} from '../ui/transcript.js';

/** Something the agent may not do by itself. */
export type Ask = {id: string; answer(yes: boolean, why?: string): void} & (
  | {kind: 'edit'; filename: string; before: string; after: string; change(after: string): void}
  | {kind: 'command'; command: string; risk: 'low' | 'high'; details: string[]}
);

export interface AgentState {
  entries: TranscriptEntry[];
  plan: PlanStep[];
  /** Before the first word of an answer. */
  thinking: boolean;
  /** Working since. Undefined while it waits for you. */
  startedAt?: number;
  asks: Ask[];
  contextUsed: number;
}

export interface Agent extends AgentState {
  send(message: PromptMessage): void;
  stop(): void;
}

const idle: AgentState = {entries: [], plan: [], thinking: false, asks: [], contextUsed: 6200};
let ids = 0;
const nextId = () => String(++ids);

export function useAgent({pace = 1, request}: {pace?: number; request?: string} = {}): Agent {
  const [state, setState] = useState(idle);
  const work = useRef<AbortController>(undefined);
  useEffect(() => () => work.current?.abort(), []);

  const send = ({text}: PromptMessage) => {
    const abort = new AbortController();
    work.current = abort;
    const [first] = state.entries;
    const isStory = !first || (first.kind === 'user' && first.text === text);
    // Nothing from a stopped turn may still arrive.
    const update = (change: (now: AgentState) => Partial<AgentState>) => {
      if (!abort.signal.aborted) setState(now => ({...now, ...change(now)}));
    };
    update(now => ({entries: [...now.entries, {id: nextId(), kind: 'user', text}], startedAt: Date.now()}));
    const turn = new Turn(update, abort.signal, pace);
    void (isStory ? fixTheTest(turn) : sayWhatThisIs(turn))
      .then(() => update(() => ({startedAt: undefined})))
      .catch(() => {}); // stopped
  };

  const start = useRef(() => {
    if (request) send({text: request, mentions: []});
  });
  useEffect(() => start.current(), []);

  const stop = () => {
    work.current?.abort();
    setState(now => ({
      ...now,
      startedAt: undefined,
      thinking: false,
      asks: [],
      plan: [],
      entries: now.entries.map((entry): TranscriptEntry => {
        if (entry.kind === 'assistant' && entry.status === 'streaming') return {...entry, status: 'cancelled'};
        if (entry.kind !== 'tools') return entry;
        const isOpen = ({status}: ToolCall) => status === 'running' || status === 'pending';
        return {...entry, calls: entry.calls.map(call => (isOpen(call) ? {...call, status: 'cancelled'} : call))};
      }),
    }));
  };
  return {...state, send, stop};
}

/** What a turn can do to the screen. */
class Turn {
  constructor(
    private readonly update: (change: (now: AgentState) => Partial<AgentState>) => void,
    private readonly signal: AbortSignal,
    private readonly pace: number,
  ) {}

  wait(ms: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, ms * this.pace);
      this.signal.addEventListener('abort', () => {
        clearTimeout(timer);
        reject(new Error('Stopped'));
      });
    });
  }

  async say(text: string): Promise<void> {
    const id = nextId();
    this.update(() => ({thinking: true}));
    await this.wait(900);
    this.update(now => ({thinking: false, entries: [...now.entries, {id, kind: 'assistant', status: 'streaming', text: ''}]}));
    const show = (length: number, status: 'streaming' | 'done') =>
      this.update(now => ({
        contextUsed: now.contextUsed + 40,
        entries: now.entries.map(entry => (entry.id === id && entry.kind === 'assistant' ? {...entry, text: text.slice(0, length), status} : entry)),
      }));
    for (let length = 6; length < text.length; length += 6) {
      show(length, 'streaming');
      await this.wait(28);
    }
    show(text.length, 'done');
  }

  /** Calls after each other stand together. */
  add(call: ToolCall): void {
    this.update(({entries}) => {
      const last = entries.at(-1);
      return last?.kind === 'tools'
        ? {entries: [...entries.slice(0, -1), {...last, calls: [...last.calls, call]}]}
        : {entries: [...entries, {id: nextId(), kind: 'tools', calls: [call]}]};
    });
  }

  /** Shows a call, does the work, and says how it ended. */
  async call(call: Pick<ToolCall, 'name' | 'summary'>, ms: number, end: Partial<ToolCall> = {}, progress: string[] = []): Promise<void> {
    const id = nextId();
    const change = (next: Partial<ToolCall>) =>
      this.update(now => ({
        contextUsed: now.contextUsed + 700,
        entries: now.entries.map(entry =>
          entry.kind === 'tools' ? {...entry, calls: entry.calls.map(item => (item.id === id ? {...item, ...next} : item))} : entry,
        ),
      }));
    this.add({id, ...call, status: 'running', startedAt: Date.now()});
    for (const output of progress) {
      await this.wait(ms / progress.length);
      change({output});
    }
    if (progress.length === 0) await this.wait(ms);
    change({status: 'success', output: undefined, durationMs: ms, ...end});
  }

  plan(labels: string[], done: number): void {
    const status = (i: number) => (i < done ? 'done' : i === done ? 'active' : 'todo');
    this.update(() => ({plan: done < labels.length ? labels.map((label, i) => ({id: String(i), label, status: status(i)})) : []}));
  }

  edit(filename: string, before: string, after: string): Promise<{yes: boolean; why?: string}> {
    return this.ask((id, answer) => ({
      id,
      answer,
      kind: 'edit',
      filename,
      before,
      after,
      change: next => this.update(now => ({asks: now.asks.map(ask => (ask.id === id && ask.kind === 'edit' ? {...ask, after: next} : ask))})),
    }));
  }

  command(command: string, risk: 'low' | 'high', details: string[]): Promise<{yes: boolean; why?: string}> {
    return this.ask((id, answer) => ({id, answer, kind: 'command', command, risk, details}));
  }

  private ask(make: (id: string, answer: Ask['answer']) => Ask): Promise<{yes: boolean; why?: string}> {
    return new Promise(resolve => {
      const id = nextId();
      const asked = Date.now();
      const answer = (yes: boolean, why?: string) => {
        // The time you took to answer isn't work.
        this.update(now => ({asks: now.asks.filter(ask => ask.id !== id), startedAt: now.startedAt! + Date.now() - asked}));
        resolve({yes, why});
      };
      this.update(now => ({asks: [...now.asks, make(id, answer)]}));
    });
  }
}

const before = `export async function charge(cart) {
  const res = await post('/pay', cart);
  if (!res.ok) return charge(cart);
  return res.json();
}
`;
const after = `export async function charge(cart, tries = 1) {
  const res = await post('/pay', cart);
  if (!res.ok && tries > 0) return charge(cart, tries - 1);
  return res.json();
}
`;
const steps = ['Read the test and the code', 'Stop after one retry', 'Run the test twenty times', 'Put it on main'];

async function fixTheTest(turn: Turn): Promise<void> {
  await turn.say("I'll read the test first, then the code it calls.");
  turn.plan(steps, 0);
  await turn.call({name: 'Read', summary: 'test/charge.test.ts'}, 420, {durationMs: 12});
  await turn.call({name: 'Read', summary: 'src/pay/charge.ts'}, 380, {durationMs: 9});
  await turn.call({name: 'Run', summary: 'pnpm test charge --repeat 20'}, 2600, {
    status: 'error',
    durationMs: 6100,
    output: '4 of 20 failed. Timed out after 5000 ms.',
  }, ['3 of 20 passed', '9 of 20 passed', '16 of 20 passed']);
  turn.plan(steps, 1);
  await turn.say("Found it. When the network is slow, `charge()` calls itself again and never counts the tries, so one slow reply can loop until the test times out. I'd stop after one retry:");

  const edit = await turn.edit('src/pay/charge.ts', before, after);
  turn.add({id: nextId(), name: 'Edit', summary: 'src/pay/charge.ts', status: edit.yes ? 'success' : 'cancelled', changes: {added: 2, removed: 2}, result: edit.yes ? 'approved' : 'rejected'});
  if (!edit.yes) {
    turn.plan(steps, steps.length);
    return turn.say(edit.why ? `I left the file alone. You said: "${edit.why}". A real agent would try that now.` : 'I left the file alone.');
  }
  turn.plan(steps, 2);
  await turn.call({name: 'Run', summary: 'pnpm test charge --repeat 20'}, 3400, {durationMs: 5800}, ['4 of 20 passed', '9 of 20 passed', '14 of 20 passed', '20 of 20 passed']);
  turn.plan(steps, 3);

  const push = await turn.command('git push --force origin main', 'high', ['Replaces main on the server. Commits other people pushed there would be gone.']);
  turn.plan(steps, steps.length);
  if (push.yes) await turn.call({name: 'Run', summary: 'git push --force origin main'}, 900);
  else turn.add({id: nextId(), name: 'Run', summary: 'git push --force origin main', status: 'cancelled', result: 'denied'});
  await turn.say(`Fixed. \`charge()\` now gives up after one retry. I ran the test 20 times and it passed every time.${push.yes ? '' : ' The change is only on this computer.'}`);
}

async function sayWhatThisIs(turn: Turn): Promise<void> {
  await turn.say('This agent only knows one story, so it can\'t answer that. Put your own in `agent-turn-script.ts`: everything you see here stays the same.');
}
