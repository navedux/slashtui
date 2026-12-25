// slashtui badge 0.1.0 https://slashui.dev/docs/badge
import {useTheme, type Tone} from '@slashtui/core';
import {Text} from './text.js';

export interface BadgeProps {
  /** One or two words. */
  children: string;
  tone?: Tone;
  variant?: 'subtle' | 'outline' | 'solid';
}

/** A short label beside something. Without colour it has brackets, so it never reads as part of the sentence. */
export function Badge({children, tone = 'muted', variant = 'subtle'}: BadgeProps) {
  const {colorLevel} = useTheme();
  if (colorLevel === 'none' || variant === 'outline') return <Text tone={tone}>{`[${children}]`}</Text>;
  return variant === 'solid' ? <Text tone={tone} inverse>{` ${children} `}</Text> : <Text tone={tone}>{children}</Text>;
}
