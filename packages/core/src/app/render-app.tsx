import {PassThrough, Writable} from 'node:stream';
import {Box, render, renderToString, Text, useApp, useInput, usePaste, useStdout, type AppProps} from 'ink';
import {useLayoutEffect, type ReactNode} from 'react';
import {runPager} from '../history/full-view.js';
import {openInput} from '../keys/input.js';
import {openKeyboard} from '../keys/keyboard.js';
import {RouterProvider} from '../keys/hooks.js';
import {pasted, readPresses} from '../keys/press.js';
import {Router} from '../keys/router.js';
import {findAppearance} from '../terminal/appearance.js';
import {detectCapabilities, type ColorLevel} from '../terminal/capabilities.js';
import {LiveArea} from '../terminal/live-area.js';
import {cursorRule} from '../terminal/rewrap.js';
import {safeText} from '../text/safe.js';
import {wrapText} from '../text/width.js';
import type {Surface} from '../theme/active.js';
import type {Theme} from '../theme/define.js';
import {drawableLevel} from '../theme/ink-level.js';
import {ThemeRoot} from '../theme/provider.js';
import type {Density} from '../theme/roles.js';
import {slash} from '../theme/slash.js';
import {Lines} from './logs.js';
import {minimumColumns, Screen, ScreenContext, useScreen} from './screen.js';
import {SessionContext, useSession, type Session} from './session.js';
import {toastLine, Toasts} from './toasts.js';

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
  /** Nothing moves. People can also ask for it with SLASHTUI_REDUCED_MOTION=1. */
  reducedMotion?: boolean;
  /** Take the whole window, and give back what was there on leaving. Not for someone who listens: it would be read again and again. */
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
  const reader = !logs && (env.SLASHTUI_SCREEN_READER === '1' || env.INK_SCREEN_READER === 'true');
  const fullScreen = options.fullScreen === true && !logs && !reader;

  const target = logs ? nowhere() : stdout;
  const rule = fullScreen ? undefined : cursorRule(capabilities.terminal);
  const live: LiveArea = new LiveArea(target, stderr, rule, () => screen.get().width);
  // Core has to hear about a new size before Ink does, so this comes before render().
  const screen = new Screen(target, () => live, fullScreen);
  const keyboard = logs ? undefined : openKeyboard(source, stdout);
  if (keyboard) keyboard.onPosition = (row, column) => live.answer(row, column);

  /** Draws what has changed now, and not in the next picture. */
  let drawNow = () => {};
  const router = new Router(() => drawNow());
  let full: (() => ReactNode) | undefined;
  let suspend: SuspendTerminal | undefined;
  const lines = new Lines(() => screen.get().paused);
  const toasts = new Toasts();
  /** Writes above the live area. */
  let writeAbove: (text: string) => void = () => {};
  /** Another program that has the terminal right now. */
  let lent: Promise<void> | undefined;
  // Someone can ask to leave before the app has started. Then it leaves as soon as it can.
  let early: {code: number | undefined} | undefined;
  let leave = (code?: number) => {
    early = {code};
  };

  const run = async () => {
    const lend = async (program: () => Promise<void>) => {
      if (!suspend || screen.get().paused) return;
      screen.pause(true);
      await live.rest();
      try {
        await suspend(async () => {
          await keyboard?.rest();
          await program();
        });
      } finally {
        live.wake();
        screen.pause(false);
        lines.release();
      }
    };
    const session: Session = {
      logs,
      appearance: logs ? 'dark' : await findAppearance({setting: options.appearance, env, ask: keyboard?.ask}),
      capabilities,
      env,
      reader,
      fullScreen,
      still: logs || reader || options.reducedMotion === true || env.SLASHTUI_REDUCED_MOTION === '1',
      // Every line goes through here, so none of them can carry a code into someone's terminal.
      write({to, text, spoken = text}) {
        if (reader) lines.print(() => writeAbove(wrapText(safeText(spoken), screen.get().width).map(row => row.text + '\n').join('')));
        else if (to !== 'reader') (to === 'stdout' ? stdout : stderr).write(safeText(text, {tabs: true}) + '\n');
      },
      toasts,
      toast(toast) {
        if (logs || reader) session.write(toastLine(toast));
        return logs ? () => {} : toasts.add(toast);
      },
      leave: code => leave(code),
      drawNow: () => drawNow(),
      claimFull(next) {
        if (full) throw new Error('An app can have one Scrollback. Put all entries in the same list.');
        full = next;
        return () => {
          full = undefined;
        };
      },
      showFull() {
        if (!full) return;
        const text = renderToString(provide(full(), new Router()), {columns: screen.get().columns});
        void session.lend(() => pager(text + '\n')).catch((error: unknown) => {
          console.error(error instanceof Error ? error.message : String(error));
        });
      },
      lend(program) {
        const lending = lend(program);
        lent = lending.catch(() => {});
        return lending;
      },
    };
    const surface: Surface = {
      appearance: session.appearance,
      colorLevel: drawableLevel(options.color ?? capabilities.colorLevel),
      unicode: !reader && (options.ascii === undefined ? capabilities.unicode : !options.ascii),
      density: options.density ?? 'comfortable',
      reader,
    };
    const provide = (inside: ReactNode, keys = router) => (
      <SessionContext value={session}>
        <ScreenContext value={screen}>
          <ThemeRoot theme={options.theme ?? slash} surface={surface}>
            <RouterProvider router={keys}>{inside}</RouterProvider>
          </ThemeRoot>
        </ScreenContext>
      </SessionContext>
    );

    router.globals = {'ctrl+c': () => leave(interrupted)};
    const drawn = (
      <Keys
        router={router}
        onReady={(suspendTerminal, write) => {
          suspend = suspendTerminal;
          writeAbove = write;
        }}
      >
        <Window>{app}</Window>
      </Keys>
    );
    live.hold();
    const ink = render(provide(logs ? app : drawn), {
      stdout: live.stdout,
      stderr: live.stderr,
      stdin: keyboard?.stream ?? silent(),
      exitOnCtrlC: false,
      interactive: !logs,
      patchConsole: !logs,
      alternateScreen: fullScreen,
      isScreenReaderEnabled: false, // Ink's own way repeats everything on every change. Ours is in useLog.
    });
    // Who has the keys, and what the hints are, is known right after something was drawn for the first time.
    let drawing: Promise<void> | undefined;
    drawNow = () => {
      drawing ??= ink
        .waitUntilRenderFlush()
        .catch(() => {}) // an error comes out of waitUntilExit()
        .finally(() => {
          drawing = undefined;
          live.release();
        });
    };
    drawNow();
    if (!logs) lines.takeConsole(); // after render(), so it sits on top of Ink's own patch

    const finish = async (code?: number) => {
      if (code !== undefined) process.exitCode = code;
      await lent; // someone may still be reading
      screen.finish();
      await live.rest(); // or the terminal's last answer is typed into the shell
      await ink.waitUntilRenderFlush(); // or the last thing the app said is lost
      ink.unmount();
    };
    leave = code => void finish(code);
    if (early) leave(early.code);
    return ink.waitUntilExit();
  };

  // Nobody reads the rest, like after `| head`. That's no crash, only the end.
  const closed = (error: NodeJS.ErrnoException) => {
    if (error.code !== 'EPIPE') throw error;
    leave();
  };
  if (logs) for (const stream of [stdout, stderr]) stream.on('error', closed);

  const finished = run().finally(async () => {
    // A pipe can close long after the last line was written, as long as it isn't read.
    if (logs) await Promise.all([stdout, stderr].map(stream => new Promise<void>(done => void stream.write('', () => done()))));
    for (const stream of [stdout, stderr]) stream.off('error', closed);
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

/** Everything someone types comes in here, once, and goes to the router. */
function Keys({router, onReady, children}: {router: Router; onReady(suspend: SuspendTerminal, write: (text: string) => void): void; children: ReactNode}) {
  const {suspendTerminal} = useApp();
  const {write} = useStdout();
  useLayoutEffect(() => onReady(suspendTerminal, write));
  useInput((input, key) => {
    for (const press of readPresses(input, key)) router.press(press);
  });
  usePaste(text => router.press(pasted(text)));
  return children;
}

/** Keeps the live area inside the window. */
function Window({children}: {children: ReactNode}) {
  const {columns, rows, width, tooNarrow} = useScreen();
  // Hidden, not removed: taking history off the tree would print all of it again.
  return (
    <Box flexDirection="column" width={tooNarrow ? columns : width} maxHeight={Math.max(1, rows - 1)}>
      {tooNarrow && <Text wrap="truncate">Terminal too narrow (need {minimumColumns} columns)</Text>}
      {/* What has the keys is at the bottom. If it still doesn't fit, its top goes. */}
      <Box flexDirection="column" flexShrink={1} justifyContent="flex-end" display={tooNarrow ? 'none' : 'flex'}>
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
