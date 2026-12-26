// slashtui tabs 0.1.0 https://slashui.dev/docs/tabs
import {oneLine, textWidth, truncateText, useCapabilities, useLog, useTabs, useTheme, useWidth, type Span, type Tab, type TabsOptions} from '@slashtui/core';
import {Box} from './box.js';
import {Line} from './text.js';

export type TabsProps = TabsOptions;

const gap = 4;
const wordsOf = ({label, badge}: Tab) => oneLine(badge === undefined ? label : `${label} ${badge}`);

/** Names in a row, and a line under the one that shows. When they don't fit: the name of that one, and 2/5. */
export function Tabs({tabs, ...options}: TabsProps) {
  const {activeId, index} = useTabs({tabs, ...options});
  const {icons, unicode, style} = useTheme();
  const {full, name} = useWidth();
  const {rows} = useCapabilities();
  const active = tabs[index];
  const isLines = useLog(active && {to: 'reader', text: `${wordsOf(active)}, tab ${index + 1} of ${tabs.length}`});
  if (isLines || !active) return null;

  const widths = tabs.map(tab => textWidth(wordsOf(tab)));
  const total = widths.reduce((sum, width) => sum + width + gap, -gap);
  if (name === 'compact' || total > full - 4) {
    const count = `${index + 1}/${tabs.length}`;
    return <Line spans={[{text: '  '}, {text: truncateText(wordsOf(active), full - 8 - count.length, {ascii: !unicode}), tone: 'accent', bold: true}, {text: `   ${count}`, tone: 'muted'}]} />;
  }

  const isLow = rows < 16;
  const names = tabs.flatMap((tab, i): Span[] => {
    const isActive = tab.id === activeId;
    // In a low window there's no row for the line, so a mark stands in for it. It has its own two cells everywhere.
    return [
      {text: ' '.repeat(i > 0 ? gap - 2 : 0)},
      isLow && isActive ? {text: `${icons.current} `, tone: 'accent'} : {text: '  '},
      {text: oneLine(tab.label), tone: isActive ? 'accent' : tab.disabled ? 'muted' : 'default', bold: isActive},
      ...(tab.badge === undefined ? [] : [{text: ` ${oneLine(String(tab.badge))}`, tone: 'muted'} as const]),
    ];
  });
  if (isLow) return <Line spans={names} />;
  const from = 2 + widths.slice(0, index).reduce((sum, width) => sum + width + gap, 0);
  const width = widths[index]!;
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Line spans={names} />
      <Line spans={[{text: icons.line.repeat(from), tone: 'subtle'}, {text: icons.filled.repeat(width), tone: style('accent').inverse ? 'default' : 'accent'}, {text: icons.line.repeat(full - from - width), tone: 'subtle'}]} />
    </Box>
  );
}
