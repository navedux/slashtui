// slashtui dot-title-demo 0.1.0 https://slashui.dev/docs/dot-title
import {DotTitle, type DotTitleProps} from '../ui/dot-title.js';

export function DotTitleDemo({children = 'hello', shine = true}: Partial<DotTitleProps>) {
  return <DotTitle shine={shine}>{children}</DotTitle>;
}
