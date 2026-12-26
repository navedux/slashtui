// slashui before-after 0.1.0 https://slashui.dev/docs/before-after
import {amount, formatCount, highest, oneLine, padText, textWidth, useLog, useTheme, useWidth, type Span} from '@slashtui/core';
import {Box} from './box.js';
import {Line} from './text.js';

export interface BeforeAfterRow {
  label: string;
  /** Below zero there's no bar, only the number. */
  before: number;
  after: number;
}

export interface BeforeAfterProps {
  rows: readonly BeforeAfterRow[];
  beforeLabel?: string;
  afterLabel?: string;
  /** The numbers at both ends. */
  showValues?: boolean;
  format?(value: number): string;
}

const real = (value: number) => (Number.isFinite(value) ? value : 0);
/** `-3`, `0.12`, `12.5`, `1.2k`. */
const inWords = (value: number) => (Math.abs(value) < 100 ? String(Number(value.toPrecision(3))) : `${value < 0 ? '-' : ''}${formatCount(Math.abs(value))}`);

/** Two sets of numbers, back to back, so a change is a shape and not a sum. Log: a line for each row. */
export function BeforeAfter({rows, beforeLabel = 'Before', afterLabel = 'After', showValues = false, format = inWords}: BeforeAfterProps) {
  const {icons, unicode, gap, draw} = useTheme();
  const width = useWidth().columns - 4;
  const text = rows.map(({label, before, after}) => `${label}: ${format(real(before))} before, ${format(real(after))} after`).join('\n');
  if (useLog({to: 'stdout', text})) return null;

  const labels = Math.min(Math.floor(width / 3), Math.max(0, ...rows.map(({label}) => textWidth(oneLine(label)))) + 1);
  const values = showValues ? Math.max(...rows.flatMap(({before, after}) => [before, after]).map(value => format(real(value)).length), 0) + 1 : 0;
  const side = Math.max(1, Math.floor((width - labels - 1) / 2) - values);
  const most = highest(rows.flatMap(({before, after}) => [before, after]));
  // Something small is never nothing.
  const cells = (value: number) => (most === 0 || amount(value) === 0 ? 0 : Math.max(1, Math.round((amount(value) / most) * side)));
  const number = (value: number, isLeft: boolean): Span => {
    const words = showValues ? format(real(value)) : '';
    return {text: isLeft ? words.padEnd(values) : words.padStart(values), tone: 'muted'};
  };
  return (
    <Box flexDirection="column" paddingX={2} flexShrink={0}>
      <Box marginBottom={gap}>
        <Line spans={[{text: `${' '.repeat(labels)}${beforeLabel}`.padEnd(labels + values + side + 1), tone: 'muted'}, {text: afterLabel}]} />
      </Box>
      {rows.map(({label, before, after}, i) => (
        <Line
          key={i}
          spans={[
            {text: `${padText(oneLine(label), labels - 1, {ascii: !unicode})} `, tone: 'muted'},
            number(before, true),
            {text: icons.hatch.repeat(side - cells(before)), tone: 'track'},
            {text: icons.full.repeat(cells(before)), tone: 'subtle'},
            {text: ' '},
            {text: icons.full.repeat(cells(after)), tone: draw},
            {text: icons.hatch.repeat(side - cells(after)), tone: 'track'},
            number(after, false),
          ]}
        />
      ))}
    </Box>
  );
}
