import {PassThrough, Writable} from 'node:stream';
import {Box, render, renderToString, Text, useApp, useInput, type AppProps} from 'ink';
import type {ReactNode} from 'react';
import {runPager} from '../history/full-view.js';
import {openInput} from '../keys/input.js';
import {openKeyboard} from '../keys/keyboard.js';
import {findAppearance} from '../terminal/appearance.js';
import {detectCapabilities, type ColorLevel} from '../terminal/capabilities.js';
import {LiveArea} from '../terminal/live-area.js';
import {cursorRule} from '../terminal/rewrap.js';
import type {Surface} from '../theme/active.js';
import type {Theme} from '../theme/define.js';
import {drawableLevel} from '../theme/ink-level.js';
import {ThemeRoot} from '../theme/provider.js';
import type {Density} from '../theme/roles.js';
import {slash} from '../theme/slash.js';
import {holdConsole} from './logs.js';
import {minimumColumns, Screen, ScreenContext, useScreen} from './screen.js';
import {SessionContext, useSession, type Session} from './session.js';

type SuspendTerminal = AppProps['suspendTerminal'];

/** Where an app reads and writes. Tests bring their own. */
export interface Streams {
  stdout: NodeJS.WriteStream;
  stderr: NodeJS.WriteStream;
  stdin: NodeJS.ReadStream;
  env: Record<string, string | undefined>;
  pager?(text: string): Promise<void>;
}

export interface AppOptions {
  /** Your own from defineTheme(). Without it, the built-in slash theme. */
  theme?: Theme;
  /** Light or dark. By default the terminal is asked. */
  appearance?: 'auto' | 'dark' | 'light';
  density?: Density;
  /** Fewer colours than this terminal has. For more, people set FORCE_COLOR. */
  color?: ColorLevel;
  /** Plain characters only. */
  ascii?: boolean;
  /** Take the whole window, and give back what was there on leaving. */
  fullScreen?: boolean;
}

export interface RunningApp {
  waitUntilExit(): Promise<unknown>;
  unmount(): void;
}

const interrupted = 130;

export function renderApp(app: ReactNode, options?: AppOptions): RunningApp {
  const {stdout, stderr, stdin, env} = process;
  return startApp(app, {stdout, stderr, stdin, env}, options);
}

export function startApp(app: ReactNode, streams: Streams, options: AppOptions = {}): RunningApp {
  const {stdout, stderr, stdin, env, pager = text => runPager(text, env)} = streams;
  const source = stdout.isTTY ? openInput(stdin) : undefined;
  const capabilities = detectCapabilities({
    env,
    argv: process.argv,
    platform: process.platform,
    stdout,
    hasKeyboard: source !== undefined,
  });
  const logs = !capabilities.interactive || !source;

  const target = logs ? nowhere() : stdout;
  const rule = options.fullScreen ? undefined : cursorRule(capabilities.terminal);
  const live: LiveArea = new LiveArea(target, stderr, rule, () => screen.get().width);
  // Core has to hear about a new size before Ink does, so this comes before render().
  const screen = new Screen(target, () => live, options.fullScreen === true);
  const keyboard = logs ? undefined : openKeyboard(source, stdout);
  if (keyboard) keyboard.onPosition = (row, column) => live.answer(row, column);

  let full: (() => ReactNode) | undefined;
  // Someone can ask to leave before the app has started. Then it leaves as soon as it can.
  let early: {code: number | undefined} | undefined;
  let leave = (code?: number) => {
    early = {code};
  };

  const run = async () => {
    const session: Session = {
      logs,
      appearance: logs ? 'dark' : await findAppearance({setting: options.appearance, env, ask: keyboard?.ask}),
      write(line, to) {
        (to === 'stdout' ? stdout : stderr).write(line + '\n');
      },
      leave: code => leave(code),
      claimFull(next) {
        if (full) throw new Error('An app can have one Scrollback. Put all entries in the same list.');
        full = next;
        return () => {
          full = undefined;
        };
      },
    };
    const surface: Surface = {
      appearance: session.appearance,
      colorLevel: drawableLevel(options.color ?? capabilities.colorLevel),
      unicode: options.ascii === undefined ? capabilities.unicode : !options.ascii,
      density: options.density ?? 'comfortable',
    };
    const provide = (inside: ReactNode) => (
      <SessionContext value={session}>
        <ScreenContext value={screen}>
          <ThemeRoot theme={options.theme ?? slash} surface={surface}>
            {inside}
          </ThemeRoot>
        </ScreenContext>
      </SessionContext>
    );

    const showFull = async (suspend: SuspendTerminal) => {
      if (!full || screen.get().paused) return;
      const text = renderToString(provide(full()), {columns: screen.get().columns});
      let problem: unknown;
      screen.pause(true);
      await live.rest();
      try {
        await suspend(() => pager(text + '\n'));
      } catch (error) {
        problem = error;
      }
      live.wake();
      screen.pause(false);
      held?.release();
      if (problem) console.error(problem instanceof Error ? problem.message : String(problem));
    };
    let fullView: Promise<void> | undefined;

    const drawn = (
      <Root
        onFull={suspend => {
          fullView = showFull(suspend);
        }}
      >
        <Window>{app}</Window>
      </Root>
    );
    const ink = render(provide(logs ? app : drawn), {
      stdout: live.stdout,
      stderr: live.stderr,
      stdin: keyboard?.stream ?? silent(),
      exitOnCtrlC: false,
      interactive: !logs,
      patchConsole: !logs,
      alternateScreen: options.fullScreen,
    });
    // After render(), so it sits on top of Ink's own patch.
    const held = logs ? undefined : holdConsole(() => screen.get().paused);

    const finish = async (code?: number) => {
      if (code !== undefined) process.exitCode = code;
      await fullView; // someone may still be reading
      screen.finish();
      await live.rest(); // or the terminal's last answer is typed into the shell
      await ink.waitUntilRenderFlush(); // or the last thing the app said is lost
      ink.unmount();
    };
    leave = code => void finish(code);
    if (early) leave(early.code);
    return ink.waitUntilExit();
  };

  const finished = run().finally(() => {
    screen.close();
    keyboard?.close();
    if (source !== stdin) source?.destroy();
  });
  return {waitUntilExit: () => finished, unmount: () => leave()};
}

/** Leave the app from inside it: prints what's finished, gives the terminal back, sets the exit code. */
export function useExit(): (code?: number) => void {
  return useSession().leave;
}

/** Keys that work everywhere. */
function Root({children, onFull}: {children: ReactNode; onFull(suspend: SuspendTerminal): void}) {
  const {leave} = useSession();
  const {suspendTerminal} = useApp();
  useInput((input, key) => {
    if (key.ctrl && input === 'c') leave(interrupted);
    if (key.ctrl && input === 'o') onFull(suspendTerminal);
  });
  return children;
}

/** Keeps the live area inside the window. */
function Window({children}: {children: ReactNode}) {
  const {columns, rows, width, tooNarrow} = useScreen();
  // Hidden, not removed: taking history off the tree would print all of it again.
  return (
    <Box flexDirection="column" width={tooNarrow ? columns : width} maxHeight={Math.max(1, rows - 1)}>
      {tooNarrow && <Text wrap="truncate">Terminal too narrow (need {minimumColumns} columns)</Text>}
      <Box flexDirection="column" flexShrink={1} display={tooNarrow ? 'none' : 'flex'}>
        {children}
      </Box>
    </Box>
  );
}

// In log mode nothing is drawn and no key ever arrives. The tree still runs, and parts write their own lines.
function nowhere(): NodeJS.WriteStream {
  const drop = new Writable({
    write(_chunk, _encoding, done) {
      done();
    },
  });
  return Object.assign(drop, {columns: 80, rows: 24}) as unknown as NodeJS.WriteStream;
}

function silent(): NodeJS.ReadStream {
  const nobody = {isTTY: true, setRawMode() {}, ref() {}, unref() {}};
  return Object.assign(new PassThrough(), nobody) as unknown as NodeJS.ReadStream;
}
