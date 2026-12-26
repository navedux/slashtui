// slashui update-card 0.1.0 https://slashui.dev/docs/update-card
import {amount, drawDots, joinSpans, letterDots, noise, useCapabilities, useDecision, useFrame, useTheme, useWidth, type DecisionOption, type Span, type Tone} from '@slashtui/core';
import {Box} from './box.js';
import {CardFrame} from './card-frame.js';
import {Choices} from './choices.js';
import {Line, Text} from './text.js';

export type Texture = 'slashes' | 'dots' | 'rings' | 'shades' | 'blocks' | 'signs' | 'hex';
type Answer = 'update' | 'restart' | 'notes' | 'later';

export interface UpdateCardProps {
  /** Your app: "atlas". */
  name: string;
  version: string;
  texture?: Texture;
  /** From 0 to 1 while it updates. Leave it out until then. */
  progress?: number;
  /** Under the bar: "12.4 of 31 MB". */
  note?: string;
  onUpdate(): void;
  /** Shows a button for the release notes. The card stays. */
  onNotes?(): void;
  /** Asks to restart once it's done. */
  onRestart?(): void;
  onLater?(): void;
}

const textures: Record<Exclude<Texture, 'hex'>, string> = {slashes: ' ·╱╱█', dots: ' ·•●●', rings: ' ·○◎●', shades: ' ░▒▓█', blocks: ' ▁▄▆█', signs: ' .+%@'};
const tones: readonly Tone[] = ['track', 'accentLow', 'accentMid'];
const height = 5;

/** A new version. Its texture turns into the progress bar, and then into the number. Log: a line at each of the three. */
export function UpdateCard({name, version, texture = 'slashes', progress, note, onUpdate, onNotes, onRestart, onLater}: UpdateCardProps) {
  const share = progress === undefined ? undefined : Math.min(1, amount(progress));
  const isDone = share === 1;
  const isMoving = share !== undefined && !isDone;
  const options: DecisionOption<Answer>[] = [
    isDone ? {value: 'restart', label: 'Restart'} : {value: 'update', label: 'Update'},
    ...(onNotes ? [{value: 'notes', label: "What's new", stays: true} as const] : []),
    {value: 'later', label: 'Later', cancels: true},
  ];
  const decision = useDecision<Answer>({
    id: `${name} ${version} ${isDone}`,
    options,
    resolved: isMoving || (isDone && !onRestart) ? 'update' : undefined,
    unattended: 'later', // a log never updates by itself
    log: isDone ? `[ok] ${name} ${version} is ready` : isMoving ? `[info] Updating ${name} to ${version}` : `[info] ${name} ${version} is available`,
    onDecide(answer) {
      ({update: onUpdate, restart: onRestart, notes: onNotes, later: onLater})[answer]?.();
    },
  });
  const {reader, gap} = useTheme();
  const {rows} = useCapabilities();
  const art = !reader && rows >= 16 && <Box flexDirection="column" marginBottom={1}><Art texture={texture} version={version} share={share} /></Box>;
  const title = isDone ? `${name} ${version} is ready` : `${name} ${version} is available`;
  if (isMoving || !decision.visible) {
    if (share === undefined) return null; // another question comes first
    return (
      <Box border="none" title={isDone ? title : `Updating to ${version}`} titleRight={isDone ? [] : [{text: `${Math.floor(share * 100)}%`}]}>
        <Box flexDirection="column" marginTop={gap}>{art}{isMoving && <Text tone="muted">{note ?? ' '}</Text>}</Box>
      </Box>
    );
  }
  return <CardFrame decision={decision} title={title}>{art}<Choices decision={decision} /></CardFrame>;
}

/** Clouds that drift. The bar comes in from the left, and at the end only the number stays bright. */
function Art({texture, version, share}: {texture: Texture; version: string; share?: number}) {
  const {unicode, draw} = useTheme();
  const time = useFrame() / 12;
  const {columns} = useWidth();
  const isDone = share !== undefined && share >= 1;
  const letters = letterDots(version, columns * 2 - 4, height * 4);
  const number = isDone ? drawDots(columns, height, (x, y) => letters.isOn(x - 2, y), !unicode) : [];
  const cell = (x: number, y: number): Span => {
    const sign = number[y]?.[x];
    if (sign && sign !== ' ') return {text: sign, tone: draw};
    const cloud = Math.max(0, Math.min(1, (0.72 * noise(x / 5 + time * 0.05, y / 1.5 + 9, time * 0.16) + 0.28 * noise(x / 2.3, y / 1.1 + 40, time * 0.27) - 0.36) / 0.38));
    const edge = share === undefined ? -1 : share * (columns + 5) - x - noise(x * 3, y * 3) * 5;
    const bright = isDone ? cloud * 0.3 : edge > 2.5 ? 0.7 : edge > 0 ? 1 : share === undefined ? cloud : cloud * 0.4;
    const level = bright < 0.08 ? 0 : bright < 0.36 ? 1 : bright < 0.56 ? 2 : bright < 0.78 ? 3 : 4;
    if (level === 0) return {text: ' '};
    if (texture === 'hex') return {text: Math.floor(noise(x * 7, y * 5, Math.floor(time)) * 15.9).toString(16), tone: tones[level] ?? draw};
    return {text: textures[unicode ? texture : 'signs'][level]!, tone: tones[level] ?? draw};
  };
  return Array.from({length: height}, (_, y) => <Line key={y} spans={joinSpans(Array.from({length: columns}, (__, x) => cell(x, y)))} />);
}
