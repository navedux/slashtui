/** `12ms`, `4.2s`, `12s`, `1m 04s`. One decimal under ten seconds, none after that. `whole` is for a time that still counts: `0s`, `4s`. */
export function formatDuration(ms: number, {whole: isWhole = false}: {whole?: boolean} = {}): string {
  if (isWhole && ms < 60_000) return `${Math.floor(ms / 1000)}s`;
  if (isWhole) return formatDuration(Math.floor(ms / 1000) * 1000);
  if (Math.round(ms) < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (Number(seconds.toFixed(1)) < 10) return `${seconds.toFixed(1)}s`;
  const whole = Math.round(seconds);
  if (whole < 60) return `${whole}s`;
  const two = (part: number) => String(part).padStart(2, '0');
  if (whole < 3600) return `${Math.floor(whole / 60)}m ${two(whole % 60)}s`;
  return `${Math.floor(whole / 3600)}h ${two(Math.floor((whole % 3600) / 60))}m`;
}

/** `999`, `12.4k`, `128k`, `1.2M`. */
export function formatCount(count: number): string {
  if (count < 1000) return String(Math.round(count));
  const [unit, size] = count < 999_500 ? ['k', 1000] : ['M', 1_000_000];
  const value = count / size;
  return `${value < 99.95 ? value.toFixed(1).replace(/\.0$/, '') : Math.round(value)}${unit}`;
}

/** `$0.042`, `$1.25`. */
export function formatCost(usd: number): string {
  if (usd === 0) return '$0';
  if (usd < 0.001) return '<$0.001';
  return `$${usd.toFixed(usd < 0.1 ? 3 : 2)}`;
}
