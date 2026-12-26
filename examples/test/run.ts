import {execFile} from 'node:child_process';
import {join} from 'node:path';
import {promisify} from 'node:util';

/** Runs a built example with its output in a file, the way a CI run does. Build first. */
export async function run(example: string, ...args: string[]): Promise<{stdout: string; stderr: string; code: number}> {
  const main = join(import.meta.dirname, '../dist', example, 'main.js');
  const env = {...process.env, FORCE_COLOR: undefined};
  try {
    return {...(await promisify(execFile)('node', [main, ...args], {env})), code: 0};
  } catch (error) {
    return error as {stdout: string; stderr: string; code: number};
  }
}
