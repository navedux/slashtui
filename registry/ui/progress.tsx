// slashtui progress 0.1.0 https://slashui.dev/docs/progress
import {textWidth, truncateText, useCapabilities, useFrame, useLog, useTheme, useWidth, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Line} from './text.js';

export interface ProgressProps {
  value?: number;
  max?: number;
  label?: string;
  showPercent?: boolean;
  /** Cells for all of it. Without it, as wide as text goes. */
  width?: number;
  /** Nobody knows how long it takes. */
  indeterminate?: boolean;
}

/** How far something is. Log: a line at 0, 25, 50, 75 and 100 percent. */
export function Progress({value = 0, max = 100, label, showPercent = true, width, indeterminate = false}: ProgressProps) {
  const {icons, unicode} = useTheme();
  const {still} = useCapabilities();
  const {columns} = useWidth();
  const frame = useFrame(indeterminate);
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) || 0 : 0;
  const quarter = Math.floor(share * 4) * 25;
  const name = label ?? 'Progress';
  if (useLog(indeterminate ? `[info] ${name}` : `[${quarter === 100 ? 'ok' : 'info'}] ${name} ${quarter}%`)) return null;

  const room = Math.min(width ?? Infinity, columns - 4);
  const words = label ? truncateText(label, Math.max(8, Math.floor(room / 2)), {ascii: !unicode}) : '';
  const start: Span[] = words ? [{text: `${words}  `}] : [];
  const percent = showPercent && !indeterminate ? `  ${Math.floor(share * 100)}%`.padStart(6) : '';
  const cells = Math.max(0, room - (words ? textWidth(words) + 2 : 0) - percent.length);

  const line = (icon: string, count: number, tone?: Span['tone']): Span => ({text: icon.repeat(Math.max(0, count)), tone});
  const bar = (): Span[] => {
    if (!indeterminate) {
      const filled = Math.round(share * cells);
      return [line(icons.full, filled, share === 1 ? 'success' : 'accent'), line(icons.hatch, cells - filled, 'track')];
    }
    if (still) return [{text: 'working', tone: 'muted'}];
    // A piece goes to the end and comes back.
    const piece = Math.max(2, Math.floor(cells / 5));
    const way = Math.max(1, cells - piece);
    const at = way - Math.abs((frame % (2 * way)) - way);
    return [line(icons.hatch, at, 'track'), line(icons.full, piece, 'accent'), line(icons.hatch, cells - piece - at, 'track')];
  };
  return (
    <Box paddingX={2} flexShrink={0}>
      <Line spans={[...start, ...bar(), ...(percent ? [{text: percent, tone: 'muted'} as const] : [])]} />
    </Box>
  );
}
