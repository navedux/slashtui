import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename, join} from 'node:path';
import {runProgram} from './program.js';
import {useSession} from './session.js';

/**
 * Opens text in the person's own editor, and gives back what they saved. Undefined when they changed nothing.
 * The file name only decides how the editor colours it. The real file isn't touched.
 */
export function useEditor(): (text: string, filename?: string) => Promise<string | undefined> {
  const {env, lend} = useSession();
  return async (text, filename = 'text.txt') => {
    const command = env.VISUAL || env.EDITOR || (process.platform === 'win32' ? 'notepad' : 'vi');
    const folder = await mkdtemp(join(tmpdir(), 'slashtui-'));
    const file = join(folder, basename(filename));
    try {
      await writeFile(file, text);
      await lend(() => runProgram(command, {file})).catch((error: unknown) => {
        throw new Error(`${error instanceof Error ? error.message : String(error)} Set EDITOR to the one you use.`);
      });
      const saved = await readFile(file, 'utf8');
      return saved === text ? undefined : saved;
    } finally {
      await rm(folder, {recursive: true, force: true});
    }
  };
}
