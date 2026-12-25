// No em or en dashes in any file git would keep. Prints file:line for each one.
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';

const longDash = /[\u2013\u2014]/;
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {encoding: 'utf8'})
  .split('\0')
  .filter(file => file && existsSync(file));

const found = [];
for (const file of files) {
  for (const [i, line] of readFileSync(file, 'utf8').split('\n').entries()) {
    if (longDash.test(line)) found.push(`${file}:${i + 1}  ${line.trim().slice(0, 80)}`);
  }
}

if (found.length > 0) {
  console.log(found.join('\n'));
  process.exitCode = 1;
}
