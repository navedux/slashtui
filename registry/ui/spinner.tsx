// slashtui spinner 0.1.0 https://slashui.dev/docs/spinner
import {useCapabilities, useFrame, useLog, useTheme, type Tone} from '@slashtui/core';
import {Text} from './text.js';

export interface SpinnerProps {
  label?: string;
  tone?: Tone;
  variant?: 'dots' | 'line' | 'pulse';
}

const line = ['-', '\\', '|', '/'];
const pulse = {unicode: ['·', '•', '●', '●', '•', '·'], ascii: ['.', 'o', 'O', 'O', 'o', '.']};

/** Something is running. Use one at a time. Log: the label, once. */
export function Spinner({label, tone, variant = 'dots'}: SpinnerProps) {
  const {still} = useCapabilities();
  const {icons, spinner, unicode} = useTheme();
  const frame = useFrame();
  if (useLog(label && `[info] ${label}`)) return null;
  const frames = {dots: spinner, line, pulse: unicode ? pulse.unicode : pulse.ascii}[variant];
  return (
    <Text>
      <Text tone={tone}>{still ? icons.current : frames[frame % frames.length]}</Text>
      {label && ` ${label}`}
    </Text>
  );
}
