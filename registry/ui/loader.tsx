// slashui loader 0.1.0 https://slashui.dev/docs/loader
import {useCapabilities, useFrame, useLog, useTheme, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {glowAt} from './spinner.js';
import {Line} from './text.js';

export interface LoaderProps {
  kind?: 'shimmer' | 'slashes' | 'hexagon' | 'bars' | 'spinner';
  label?: string;
  speed?: 'slow' | 'normal' | 'fast';
}

const speeds = {slow: 0.5, normal: 1, fast: 1.8};
const heights = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];

/** Five ways to say it's working. One at a time is enough. Log: the label, once. */
export function Loader({kind = 'shimmer', label = 'Thinking', speed = 'normal'}: LoaderProps) {
  const theme = useTheme();
  const {icons, spinner, unicode, draw} = theme;
  const {still} = useCapabilities();
  const frame = useFrame() * speeds[speed];
  if (useLog(`[info] ${label}`)) return null;
  const glow = glowAt(frame, theme);

  /** Pieces that light up as something passes from left to right. */
  const passing = (signs: string[], [quiet, near, bright]: [Span, Span, Span], width: number): Span[] => {
    const at = still ? signs.length / 2 : ((frame * 0.7) % (signs.length + 4 * width)) - width;
    return signs.map((text, i) => ({...(Math.abs(i - at) < width / 2 ? bright : Math.abs(i - at) < width ? near : quiet), text}));
  };
  const looks: Record<NonNullable<LoaderProps['kind']>, () => Span[]> = {
    shimmer: () => passing([...label], [{text: '', tone: 'subtle'}, {text: '', tone: 'muted'}, {text: '', bold: true}], 3),
    slashes: () => [...passing(Array<string>(12).fill(icons.hatch), [{text: '', tone: 'track'}, {text: '', tone: 'accentMid'}, {text: '', tone: draw}], 4), {text: `  ${label}`}],
    hexagon: () => [{text: unicode ? '⬢' : '*', tone: still || frame % 14 < 8 ? draw : 'subtle'}, {text: ` ${label}`, bold: true}, {text: '.'.repeat(still ? 3 : Math.floor(frame / 5) % 4), bold: true}],
    bars: () => [
      {text: Array.from({length: 4}, (_, i) => (unicode ? heights[Math.round(3.5 + 3.5 * Math.sin(frame * 0.4 + i * 1.1))] : '.oOo'[Math.floor(frame + i) % 4])).join(''), tone: draw},
      {text: `  ${label}`},
    ],
    spinner: () => [{text: still || glow ? icons.current : spinner[Math.floor(frame) % spinner.length]!, tone: glow ?? draw}, {text: ` ${label}`}],
  };
  return <Box paddingX={2} flexShrink={0}><Line spans={looks[kind]()} /></Box>;
}
