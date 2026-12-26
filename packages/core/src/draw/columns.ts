import {textWidth} from '../text/width.js';

/** A number a chart can draw. What's missing, negative or endless counts as nothing. */
export const amount = (value: number | undefined): number => (Number.isFinite(value) ? Math.max(0, value!) : 0);

/** The highest of any number of them, and 0 when there are none. */
export const highest = (values: readonly number[]): number => values.reduce((most, value) => Math.max(most, amount(value)), 0);

/** As many numbers as there are columns. Each keeps the highest of what it stands for, so a peak never disappears. */
export function resample(values: readonly number[], count: number): number[] {
  return Array.from({length: Math.max(0, count)}, (_, i) => {
    const from = Math.floor((i * values.length) / count);
    const to = Math.max(from + 1, Math.floor(((i + 1) * values.length) / count));
    return highest(values.slice(from, to));
  });
}

const eighths = ' ▁▂▃▄▅▆▇█';

/** Columns that grow in eighths of a cell, one string for each row, the top one first. */
export function columnRows(values: readonly number[], rows: number, max: number, ascii = false): string[] {
  const heights = values.map(value => {
    const height = max > 0 ? Math.min(1, amount(value) / max) * rows * 8 : 0;
    return height > 0 ? Math.max(1, Math.round(height)) : 0;
  });
  return Array.from({length: rows}, (_, row) =>
    heights
      .map(height => {
        const part = Math.max(0, Math.min(8, height - (rows - 1 - row) * 8));
        return ascii ? (part > 4 ? '#' : part > 0 ? ':' : ' ') : eighths[part]!;
      })
      .join(''),
  );
}

/** Words under a chart: the first at its start, the last at its end. In a narrow one, those in the middle go. */
export function spreadLabels(labels: readonly string[], width: number): string {
  const last = labels.length - 1;
  const place = (label: string, share: number) => Math.round(share * (width - textWidth(label)));
  for (let every = 1; every <= Math.max(1, last); every++) {
    let row = '';
    const shown = labels.filter((_, i) => i === last || (i % every === 0 && last - i >= every));
    const fits = shown.every(label => {
      const at = place(label, last === 0 ? 0 : labels.indexOf(label) / last);
      if (textWidth(label) > width || (row !== '' && at < textWidth(row) + 2)) return false;
      row += ' '.repeat(at - textWidth(row)) + label;
      return true;
    });
    if (fits) return row;
  }
  return '';
}
