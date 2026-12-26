import {spawnSync} from 'node:child_process';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {expect, test} from 'vitest';

const root = join(import.meta.dirname, '..');
const film = (...names) => spawnSync(process.execPath, [join(root, 'scripts/film.mjs'), ...names], {env: {PATH: dirname(process.execPath)}, encoding: 'utf8'});

test('without VHS it says what to install, and stops', () => {
  const {status, stdout, stderr} = film();
  expect(status).toBe(1);
  expect(stdout).toBe('');
  expect(stderr).toBe('[error] The films are made with VHS, and it is not on this computer. On a Mac: brew install vhs. Anywhere else: https://github.com/charmbracelet/vhs#installation\n');
});

test('a film nobody has written is an error that names the others', () => {
  const {status, stderr} = film('select');
  expect(status).toBe(1);
  expect(stderr).toBe('[error] There is no film called select. There are agent, demo and deploy.\n');
});

test('every film has its own file and window, the same look, and starts something that exists', () => {
  const tapes = readdirSync(join(root, 'films')).filter(file => file.endsWith('.tape') && file !== 'look.tape');
  for (const file of tapes) {
    const text = readFileSync(join(root, 'films', file), 'utf8');
    expect(text).toMatch(new RegExp(`\nOutput films/${file.replace('.tape', '')}\\.mp4\nSet Columns \\d+\nSet Rows \\d+\nSource films/look\\.tape\n`));
  }
  const look = readFileSync(join(root, 'films/look.tape'), 'utf8');
  expect(look).not.toMatch(/^Set (Columns|Rows)/m); // it comes later, so it would win
  const programs = Array.from(look.matchAll(/node (\S+\.js)/g), ([, path]) => path);
  expect(programs).toHaveLength(tapes.length);
  for (const path of programs) expect(existsSync(join(root, path)), path).toBe(true);
});
