// slashui dot-title-demo 0.1.0 https://slashui.dev/docs/dot-title
import {DotTitle, type DotTitleProps} from '../ui/dot-title.js';

export function DotTitleDemo({children = 'hello', texture = 'dots', height = 8, shine = true}: Partial<DotTitleProps>) {
  return <DotTitle texture={texture} height={height} shine={shine}>{children}</DotTitle>;
}
