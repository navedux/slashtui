// slashtui before-after-demo 0.1.0 https://slashui.dev/docs/before-after
import {BeforeAfter, type BeforeAfterProps} from '../ui/before-after.js';

const before = [80, 80, 220, 200, 360, 300, 420, 580, 820, 840, 760, 900, 620];
const after = [170, 150, 200, 240, 270, 340, 450, 560, 620, 800, 1000, 860, 760];
const rows = before.map((count, i) => ({label: `${7 + i}:00`, before: count, after: after[i]!}));

export function BeforeAfterDemo({showValues = false}: Partial<BeforeAfterProps>) {
  return <BeforeAfter rows={rows} showValues={showValues} />;
}
