import {openSync} from 'node:fs';
import {ReadStream} from 'node:tty';

/** Where keys come from. When something is piped in, that's the terminal itself, so `cat error.log | myagent` still takes keys. */
export function openInput(stdin: NodeJS.ReadStream): NodeJS.ReadStream | undefined {
  if (stdin.isTTY) return stdin;
  try {
    return new ReadStream(openSync('/dev/tty', 'r'));
  } catch {
    return undefined;
  }
}
