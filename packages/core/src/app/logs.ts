const methods = ['debug', 'dir', 'error', 'info', 'log', 'table', 'trace', 'warn'] as const;

/** Lines that go above the live area. While another program has the terminal they wait, because Ink throws them away. */
export class Lines {
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly isHeld: () => boolean) {}

  readonly print = (line: () => void): void => {
    if (this.isHeld()) this.waiting.push(line);
    else line();
  };

  /** Console lines too. Call it after render(). Ink puts the real console back when the app leaves, and that removes this too. */
  takeConsole(): void {
    for (const method of methods) {
      const write = console[method] as (...args: unknown[]) => void;
      console[method] = (...args: unknown[]) => this.print(() => write(...args));
    }
  }

  release(): void {
    for (const line of this.waiting.splice(0)) line();
  }
}
