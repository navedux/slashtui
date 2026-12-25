import {openSync} from 'node:fs';
import {ReadStream} from 'node:tty';

/** Where keys come from. When something is piped in, that's the terminal itself, so `cat error.log | myagent` still takes keys. */
export function openInput(stdin: NodeJS.ReadStream): NodeJS.ReadStream | undefined {
  if (stdin.isTTY) return stdin;
  try {
    const terminal = new ReadStream(openSync('/dev/tty', 'r'));
    terminal.on('pause', () => stopReading(terminal));
    return terminal;
  } catch {
    return undefined;
  }
}

/** What Node does by itself for process.stdin, but not for a terminal opened by hand: pausing it stops the read that is already waiting. */
function stopReading(terminal: ReadStream): void {
  const {_handle: handle, _readableState: state} = terminal as unknown as {
    _handle?: {reading: boolean; readStop(): void};
    _readableState: {reading: boolean};
  };
  if (!handle?.reading) return;
  handle.reading = false;
  state.reading = false;
  handle.readStop();
}
