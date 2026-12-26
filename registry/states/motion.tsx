import {useHints} from '@slashtui/core';
import {keys} from '@slashtui/core/testing';
import {DotTitle} from '../ui/dot-title.js';
import {Loader} from '../ui/loader.js';
import {PromptBox} from '../ui/prompt-box.js';
import {Stack} from '../ui/stack.js';
import {TokenStatusBar} from '../ui/token-status-bar.js';
import {UpdateCard, type Texture} from '../ui/update-card.js';
import {hard, noop, type States} from './kit.js';

const update = {name: 'atlas', version: '1.4.0', onUpdate: noop};
const Status = () => <TokenStatusBar hints={useHints()} />;
const textures: Texture[] = ['slashes', 'dots', 'rings', 'shades', 'blocks', 'signs', 'hex'];

export const states: States = {
  'a new version': {part: 'update-card', app: <><UpdateCard {...update} onNotes={noop} /><Status /></>, keeps: ['atlas 1.4.0 is available', '❯ Update', "What's new", 'Later']},
  'a new version while someone types': {part: 'update-card', app: <><UpdateCard {...update} /><PromptBox onSubmit={noop} /></>, press: ['wait'], keeps: ['tab to answer']},
  'half way': {part: 'update-card', app: <UpdateCard {...update} progress={0.42} note="13 of 31 MB" />, keeps: ['Updating to 1.4.0', '42%', '13 of 31 MB']},
  'ready to start again': {part: 'update-card', app: <><UpdateCard {...update} progress={1} onRestart={noop} /><Status /></>, keeps: ['atlas 1.4.0 is ready', '❯ Restart']},
  'every texture': {part: 'update-card', rows: 90, app: <Stack>{textures.map(texture => <UpdateCard key={texture} {...update} texture={texture} progress={0.6} />)}</Stack>, keeps: ['60%']},
  'five loaders': {part: 'loader', app: <Stack gap={0}>{(['shimmer', 'slashes', 'hexagon', 'bars', 'spinner'] as const).map(kind => <Loader key={kind} kind={kind} label={`A ${kind} one`} />)}</Stack>, keeps: ['A shimmer one', 'A spinner one']},
  'a title': {part: 'dot-title', app: <Stack><DotTitle>hello</DotTitle><DotTitle height={4} shine={false}>atlas 1.4.0</DotTitle></Stack>, spoken: ['hello']},
  'a title with signs it has no letters for': {part: 'dot-title', foreign: true, app: <Stack><DotTitle>{hard}</DotTitle><DotTitle height={2}>Too low for letters</DotTitle></Stack>, press: [keys.esc], keeps: ['Too low for letters']},
};
