import {tokenize, type ParseOptions} from 'sugar-high/core';
import {lang, languages} from 'sugar-high/lang';
import type {Tone} from '../theme/roles.js';
import type {Span} from './spans.js';

// sugar-high numbers its kinds of tokens. Few colours are easier to read than many, so the rest stays plain.
const tones: Record<number, Tone> = {1: 'keyword', 2: 'string', 5: 'function', 8: 'comment'};
const names = [0, 4];

function optionsFor(language: string | undefined): ParseOptions | undefined {
  const name = language ? lang(language.toLowerCase()) : undefined;
  return name ? (languages.find(({id}) => id === name)?.config ?? {}) : undefined;
}

/** Code in rows of spans, one for each source line. Without a language we know, it stays plain. */
export function codeLines(code: string, language?: string): Span[][] {
  const options = optionsFor(language);
  if (!options) return code.split('\n').map(text => (text ? [{text}] : []));
  const lines: Span[][] = [[]];
  const tokens = tokenize(code, options);
  for (const [at, [type, value]] of tokens.entries()) {
    const isCall = names.includes(type) && tokens[at + 1]?.[1] === '(';
    const tone = isCall ? 'function' : tones[type];
    for (const [i, text] of value.split('\n').entries()) {
      if (i > 0) lines.push([]);
      if (!text) continue;
      const line = lines.at(-1)!;
      const last = line.at(-1);
      if (last && last.tone === tone) last.text += text;
      else line.push(tone ? {text, tone} : {text});
    }
  }
  return lines;
}

/** `src/pay/charge.ts` is `ts`. */
export const languageOf = (filename: string): string => /\.([^./\\]+)$/.exec(filename)?.[1] ?? '';
