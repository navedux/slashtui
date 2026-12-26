// slashtui chart-title-demo 0.1.0 https://slashui.dev/docs/chart-title
import {ChartTitle, type ChartTitleProps} from '../ui/chart-title.js';

export function ChartTitleDemo({title = '1.2M', note = 'tokens today', right = 'highest 92k'}: Partial<ChartTitleProps>) {
  return <ChartTitle title={title} note={note} right={right} />;
}
