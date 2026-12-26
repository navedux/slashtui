import type {Key} from 'ink';
import {splitCharacters} from '../text/width.js';

export interface KeyPress {
  /** "enter", "up", "shift+tab", "ctrl+c", "alt+enter", "j". Empty for a run of text. */
  name: string;
  /** What it types, if anything. */
  text: string;
  pasted: boolean;
}

const flags = {
  upArrow: 'up',
  downArrow: 'down',
  leftArrow: 'left',
  rightArrow: 'right',
  pageUp: 'pageup',
  pageDown: 'pagedown',
  home: 'home',
  end: 'end',
  return: 'enter',
  escape: 'esc',
  tab: 'tab',
  backspace: 'backspace',
  delete: 'delete',
} as const;

export const named = (name: string): KeyPress => ({name, text: '', pasted: false});

/** A single character is a key too, for lists and choices. */
export const typed = (text: string): KeyPress => ({
  name: text === ' ' ? 'space' : splitCharacters(text).length === 1 ? text : '',
  text,
  pasted: false,
});
export const pasted = (text: string): KeyPress => ({name: '', text, pasted: true});

/** What Ink hands over, as key presses with one name each. */
export function readPresses(input: string, key: Key): KeyPress[] {
  if (key.eventType === 'release') return [];
  const flag = (Object.keys(flags) as (keyof typeof flags)[]).find(name => key[name]);
  if (flag) {
    const modifiers = [key.ctrl && 'ctrl+', key.meta && 'alt+', key.shift && 'shift+'].filter(Boolean).join('');
    return [named(flag === 'escape' ? 'esc' : modifiers + flags[flag])];
  }
  if (key.ctrl && input) return [named(`ctrl+${input === ' ' ? 'space' : input}`)];
  if (key.meta && input) return [named(`alt+${input}`)];
  return input ? readText(input) : [];
}

const controlNames: Record<string, string> = {'\r': 'enter', '\n': 'ctrl+j', '\t': 'tab'};
const nameOfControl = (code: string) => controlNames[code] ?? `ctrl+${String.fromCharCode(code.charCodeAt(0) + 96)}`;

/** Fast typing arrives in one piece: "yes" and Enter. So does a paste, in a terminal that doesn't mark pastes. */
function readText(input: string): KeyPress[] {
  // With a line break or a tab in the middle, nobody typed this. Then none of it is a key.
  if (/[\r\n\t][^\x01-\x1a]/.test(input)) return [pasted(input)];
  return (input.match(/[\x01-\x1a]|[^\x01-\x1a]+/g) ?? []).map(part => (/^[\x01-\x1a]$/.test(part) ? named(nameOfControl(part)) : typed(part)));
}
