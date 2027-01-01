// slashui chart-title-demo 0.1.0 https://slashui.dev/docs/chart-title
import {columnRows, useTheme, useWidth} from '@slashtui/core';
import {ChartTitle, type ChartTitleProps} from '../ui/chart-title.js';
import {Text} from '../ui/text.js';

/** Thousands of tokens, 1.2M together. */
const data = [18, 22, 31, 28, 20, 14, 10, 15, 19, 9, 13, 23, 33, 40, 36, 47, 64, 92, 76, 58, 46, 38, 44, 50, 40, 29, 26, 20, 24, 31, 27, 18, 12, 17, 26, 34, 29, 21];

export function ChartTitleDemo({title = '1.2M', note = 'tokens today', right = 'highest 92k'}: Partial<ChartTitleProps>) {
  const {draw, unicode} = useTheme();
  const {columns} = useWidth();
  const shown = data.slice(-Math.floor((columns - 3) / 2)); // as many as fit, the newest ones
  const rows = columnRows(shown.flatMap(value => [value, 0]), 3, 92, !unicode); // with an empty cell after each
  return (
    <>
      <ChartTitle title={title} note={note} right={right} />
      <Text tone={draw}>{rows[0]}</Text>
      <Text tone="accentMid">{rows[1]}</Text>
      <Text tone="accentLow">{rows[2]}</Text>
    </>
  );
}
