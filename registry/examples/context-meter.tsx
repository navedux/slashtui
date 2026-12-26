// slashtui context-meter-demo 0.1.0 https://slashui.dev/docs/context-meter
import {ContextMeter, type ContextMeterProps} from '../ui/context-meter.js';

const parts = [
  {label: 'System', tokens: 12_000},
  {label: 'Files', tokens: 38_000},
  {label: 'Chat', tokens: 26_000},
];

export function ContextMeterDemo({height = 5}: Partial<ContextMeterProps>) {
  return <ContextMeter parts={parts} limit={200_000} height={height} />;
}
