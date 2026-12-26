# Connect your agent

Parts take plain data, so any model fits. You turn what it sends into a list of entries, and the parts draw them.

## Start from a whole screen

```sh
npx shadcn@latest add https://slashui.dev/r/agent-turn.json
```

`agent-turn.tsx` is a finished screen with a prompt, a plan, tool calls and approvals. It runs on a pretend agent in `agent-turn-script.ts`. Put your own in there, keep what `useAgent()` returns, and the screen doesn't have to change. [Its page](https://slashui.dev/docs/agent-turn.md) lists every field.

Or build it up yourself. That's the rest of this page.

## One list of entries

[Transcript](https://slashui.dev/docs/transcript.md) draws a whole conversation from one array. You need one function: it adds an entry, or puts a new version in the place of the one with the same id.

| Your model | You |
|---|---|
| starts to write | add an `assistant` entry with `status: 'streaming'` |
| sends more words | put it again with all the words so far |
| is done writing | put it again with `status: 'done'` |
| uses a tool | add a `tools` entry with a call that has `status: 'running'` and `startedAt` |
| gets the result | put it again with `success` or `error`, `durationMs` and `output` |
| wants something it has to ask for | show a card, and wait for the answer |
| is stopped with Esc | abort the request, and put the entry with `status: 'cancelled'` |
| breaks off | put it with `status: 'error'` and the reason in `error` |

An entry that's done moves into the terminal's scrollback, where nothing can change it any more. So finish one before you start the next.

## The whole thing

This runs as it is. It asks before it runs a command, and Esc stops it.

```sh
npx shadcn@latest add https://slashui.dev/r/transcript.json https://slashui.dev/r/prompt-box.json https://slashui.dev/r/permission-card.json
```

```tsx
import {exec} from 'node:child_process';
import {promisify} from 'node:util';
import {renderApp, type PromptMessage} from '@slashtui/core';
import {useRef, useState} from 'react';
import {PermissionCard} from './components/slashtui/permission-card.js';
import {PromptBox} from './components/slashtui/prompt-box.js';
import {Transcript, type TranscriptEntry} from './components/slashtui/transcript.js';

/** Turn what your model's SDK sends into these. */
type Event = {type: 'words'; text: string} | {type: 'command'; command: string};

/** The call to your model goes here. This one always says the same. Like fetch(), it throws when you abort it. */
async function* askModel(question: string, signal: AbortSignal): AsyncGenerator<Event> {
  for (const word of `You wrote "${question}". Let me see which Node this is.`.split(/(?<= )/)) {
    await new Promise(done => setTimeout(done, 60));
    signal.throwIfAborted();
    yield {type: 'words', text: word};
  }
  yield {type: 'command', command: 'node --version'};
}

interface Question {
  command: string;
  answer(isAllowed: boolean): void;
}

function App() {
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);
  const [question, setQuestion] = useState<Question>();
  const [isWorking, setIsWorking] = useState(false);
  const work = useRef<AbortController>(undefined);

  /** Adds an entry, or takes the place of the one with the same id. */
  const put = (entry: TranscriptEntry) =>
    setEntries(now => (now.some(({id}) => id === entry.id) ? now.map(old => (old.id === entry.id ? entry : old)) : [...now, entry]));

  const runCommand = async (command: string, signal: AbortSignal) => {
    const isAllowed = await new Promise<boolean>(answer => {
      setQuestion({command, answer});
      signal.addEventListener('abort', () => answer(false));
    });
    setQuestion(undefined);
    const call = {id: '1', name: 'Run', summary: command, startedAt: Date.now()};
    const id = crypto.randomUUID();
    if (!isAllowed) return put({id, kind: 'tools', calls: [{...call, status: 'cancelled'}]});
    put({id, kind: 'tools', calls: [{...call, status: 'running'}]});
    const {output, status} = await promisify(exec)(command, {signal}).then(
      ({stdout}) => ({output: stdout.trim(), status: 'success' as const}),
      (error: Error) => ({output: error.message, status: signal.aborted ? ('cancelled' as const) : ('error' as const)}),
    );
    put({id, kind: 'tools', calls: [{...call, status, output, result: output, durationMs: Date.now() - call.startedAt}]});
  };

  const send = async ({text: question}: PromptMessage) => {
    const {signal} = (work.current = new AbortController());
    setIsWorking(true);
    put({id: crypto.randomUUID(), kind: 'user', text: question});
    let id = crypto.randomUUID();
    let text = '';
    try {
      for await (const event of askModel(question, signal)) {
        if (event.type === 'words') {
          text += event.text;
          put({id, kind: 'assistant', text, status: 'streaming'});
          continue;
        }
        if (text) put({id, kind: 'assistant', text, status: 'done'});
        await runCommand(event.command, signal); // and give your model the output
        id = crypto.randomUUID();
        text = '';
      }
      if (text) put({id, kind: 'assistant', text, status: 'done'});
    } catch (error) {
      // Esc ends up here, and so does a lost connection.
      put({id, kind: 'assistant', text, status: signal.aborted ? 'cancelled' : 'error', error: error instanceof Error ? error.message : String(error)});
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <>
      <Transcript entries={entries} />
      {question && (
        <PermissionCard title="Run this command?" action={question.command} onDecision={scope => question.answer(scope !== 'deny')} />
      )}
      <PromptBox busy={isWorking} onSubmit={message => void send(message)} onInterrupt={() => work.current?.abort()} />
    </>
  );
}

renderApp(<App />);
```

## Good to know

- While `busy` is true, new messages wait in the prompt's own queue. The next one is sent when it's false again.
- A card takes the place of the prompt and waits until someone has stopped typing, so a key meant for the prompt never says yes. Show it while the prompt stays on the page.
- Set `risk="high"` for anything that can't be undone. It starts on No, and has no lasting yes.
- The words can be Markdown. Headings, lists, tables, links and code with colours are drawn while they arrive.
- In a log, the model's words go to stdout and everything else to stderr. [Logs and CI](https://slashui.dev/docs/logs.md) has the rest.
