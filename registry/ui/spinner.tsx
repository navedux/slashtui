// slashui spinner 0.1.0 https://slashui.dev/docs/spinner
import {useCapabilities, useFrame, useLog, useTheme, type ActiveTheme, type Tone} from '@slashtui/core';
import {Text} from './text.js';

export interface SpinnerProps {
  label?: string;
  tone?: Tone;
  /** `theme` is the one your theme has. */
  variant?: 'theme' | 'line' | 'pulse';
}

const line = ['-', '\\', '|', '/'];
const pulse = {unicode: ['·', '•', '●', '●', '•', '·'], ascii: ['.', 'o', 'O', 'O', 'o', '.']};

const light: readonly Tone[] = ['accent', 'accent', 'accent', 'accentMid', 'accentLow', 'track', 'track', 'accentLow', 'accentMid', 'accent'];

/** How bright the theme's square is now. Nothing for another spinner, or where everything is equally bright. */
export function glowAt(frame: number, {icons, spinner, draw}: ActiveTheme): Tone | undefined {
  return draw === 'accent' && spinner[0] === icons.current ? light[Math.floor(frame / 1.5) % light.length] : undefined;
}

/** Something is running. Use one at a time. Log: the label, once. */
export function Spinner({label, tone, variant = 'theme'}: SpinnerProps) {
  const {still} = useCapabilities();
  const theme = useTheme();
  const {icons, spinner, unicode} = theme;
  const frame = useFrame();
  if (useLog(label && `[info] ${label}`)) return null;
  const frames = {theme: spinner, line, pulse: unicode ? pulse.unicode : pulse.ascii}[variant];
  const glow = variant === 'theme' && !tone ? glowAt(frame, theme) : undefined;
  return (
    <Text>
      <Text tone={glow ?? tone}>{still || glow ? icons.current : frames[frame % frames.length]}</Text>
      {label && ` ${label}`}
    </Text>
  );
}
