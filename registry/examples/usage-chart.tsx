// slashtui usage-chart-demo 0.1.0 https://slashui.dev/docs/usage-chart
import {noise, useExit} from '@slashtui/core';
import {useEffect, useState} from 'react';
import {UsageChart, type UsageChartProps} from '../ui/usage-chart.js';

/** Tokens in one step of time. Yours come from your agent. */
const tokens = (i: number) => Math.round(92_000 * (0.1 + 0.75 * noise(i / 9, 2) ** 1.5 + 0.15 * noise(i / 2, 3)));

export function UsageChartDemo({shape = 'area', height = 8}: Partial<UsageChartProps>) {
  const exit = useExit();
  const [data, setData] = useState(() => Array.from({length: 76}, (_, i) => tokens(i)));
  const at = data.length;
  useEffect(() => {
    if (at === 116) return exit();
    const timer = setTimeout(() => setData(now => [...now, tokens(at)]), 250);
    return () => clearTimeout(timer);
  }, [at, exit]);

  return (
    <UsageChart
      title="1.2M"
      note="tokens today"
      data={data.slice(-76)}
      shape={shape}
      height={height}
      labels={['09:00', '12:00', '15:00', '18:00']}
    />
  );
}
