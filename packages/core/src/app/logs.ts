const methods = ['debug', 'dir', 'error', 'info', 'log', 'table', 'trace', 'warn'] as const;

/**
 * Keeps console lines while another program has the terminal, because Ink throws them away.
 * Call it after render(). Ink puts the real console back when the app leaves, and that removes this too.
 */
export function holdConsole(isHeld: () => boolean): {release(): void} {
  const waiting: (() => void)[] = [];
  for (const method of methods) {
    const print = console[method] as (...args: unknown[]) => void;
    console[method] = (...args: unknown[]) => {
      if (isHeld()) waiting.push(() => print(...args));
      else print(...args);
    };
  }
  return {
    release() {
      for (const print of waiting.splice(0)) print();
    },
  };
}
