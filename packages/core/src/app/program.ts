import {spawn} from 'node:child_process';
import {closeSync, openSync} from 'node:fs';

const commandNotFound = 127;

/**
 * Runs another program in this terminal, and waits until it's closed. Only inside `session.lend`.
 * `command` is a shell line, like "less -R". `file` is handed over as one argument, whatever is in its name.
 * With `input` that goes to the program's stdin, otherwise it gets the keyboard.
 */
export function runProgram(command: string, {file, input}: {file?: string; input?: string}): Promise<void> {
  return new Promise((resolve, reject) => {
    // Something else may be piped into the app. The other program needs the real keyboard.
    const keyboard = input === undefined && !process.stdin.isTTY ? openTerminal() : undefined;
    const stdin = input === undefined ? (keyboard ?? 'inherit') : 'pipe';
    // exec, so that stopping it stops the program itself and not only the shell around it.
    const program =
      process.platform === 'win32'
        ? spawn(`${command}${file ? ` "${file}"` : ''}`, {shell: true, stdio: [stdin, 'inherit', 'inherit']})
        : spawn('sh', ['-c', `exec ${command}${file ? ' "$1"' : ''}`, 'sh', ...(file ? [file] : [])], {stdio: [stdin, 'inherit', 'inherit']});
    const stop = () => program.kill();
    const ignore = () => {}; // ctrl+c reaches us too, but in a pager it only means "stop searching"
    process.on('SIGINT', ignore);
    process.once('exit', stop);
    program.stdin?.on('error', () => {}); // they closed it before reading everything
    program.on('error', reject);
    program.on('close', code => {
      process.off('SIGINT', ignore);
      process.off('exit', stop);
      if (keyboard !== undefined) closeSync(keyboard);
      if (code === commandNotFound) reject(new Error(`Couldn't open ${command}.`));
      else resolve();
    });
    program.stdin?.end(input);
  });
}

function openTerminal(): number | undefined {
  try {
    return openSync('/dev/tty', 'r');
  } catch {
    return undefined;
  }
}
