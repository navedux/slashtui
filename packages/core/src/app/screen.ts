import {createContext, useContext, useSyncExternalStore} from 'react';
import type {LiveArea} from '../terminal/live-area.js';

export const minimumColumns = 40;
/** Free cells on the right, so the first steps of a drag wrap nothing. */
const margin = 2;
/** After the last change, wait this long before going back to full width. */
const settleMs = 300;

export interface ScreenState {
  columns: number;
  rows: number;
  /** The width to lay out at. Smaller than the window while it is getting narrower, so nothing wraps. */
  width: number;
  /** Nothing may be printed into history right now. */
  held: boolean;
  /** Another program has the terminal. */
  paused: boolean;
  /** Too narrow to draw the app. One line stands in for it. */
  tooNarrow: boolean;
  /** This is the last thing the app draws. */
  leaving: boolean;
}

/** Follows the window's size, and lays out narrower while someone drags it narrower. */
export class Screen {
  private state: ScreenState;
  private readonly listeners = new Set<() => void>();
  private narrowing = false;
  private paused = false;
  private leaving = false;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly stdout: NodeJS.WriteStream,
    private readonly live: () => LiveArea,
    private readonly fullScreen: boolean,
  ) {
    this.state = this.next();
    stdout.on('resize', this.resized);
  }

  readonly get = (): ScreenState => this.state;

  readonly subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Another program takes the terminal, or gives it back. */
  pause(on: boolean): void {
    this.paused = on;
    this.update();
  }

  /** Before leaving: stop holding rows back. */
  finish(): void {
    clearTimeout(this.timer);
    this.narrowing = false;
    this.leaving = true;
    this.update();
  }

  close(): void {
    clearTimeout(this.timer);
    this.live().close();
    this.stdout.off('resize', this.resized);
  }

  private next(): ScreenState {
    const columns = this.stdout.columns || 80;
    const rows = this.stdout.rows || 24;
    const full = this.fullScreen ? columns : columns - margin;
    const tooNarrow = columns < minimumColumns && !this.leaving;
    return {
      columns,
      rows,
      width: Math.max(1, this.narrowing ? Math.floor(columns * 0.75) : full),
      held: this.narrowing || this.paused || tooNarrow,
      paused: this.paused,
      tooNarrow,
      leaving: this.leaving,
    };
  }

  private update(change: Partial<ScreenState> = {}): void {
    this.state = {...this.next(), ...change};
    for (const listener of this.listeners) listener();
  }

  private readonly resized = () => {
    const columns = this.stdout.columns || 80;
    const isNarrower = columns < this.state.columns;
    this.live().resized();
    if (isNarrower && !this.live().isSteady()) this.narrowing = true;
    if (this.narrowing) {
      clearTimeout(this.timer);
      this.timer = setTimeout(this.settled, settleMs);
    }
    this.update();
  };

  private readonly settled = () => {
    // Back at full width, the next drag wraps rows again. Stay narrow while that could push the live area out at the top.
    if (!this.live().hasRoom()) {
      this.timer = setTimeout(this.settled, settleMs);
      this.update({held: this.paused || this.state.tooNarrow});
      return;
    }
    this.narrowing = false;
    this.update();
  };
}

export const ScreenContext = createContext<Screen | undefined>(undefined);

export function useScreen(): ScreenState & {screen: Screen} {
  const screen = useContext(ScreenContext);
  if (!screen) throw new Error('Start your app with renderApp() from @slashtui/core.');
  return {...useSyncExternalStore(screen.subscribe, screen.get), screen};
}
