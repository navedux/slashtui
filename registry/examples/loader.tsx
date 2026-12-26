// slashtui loader-demo 0.1.0 https://slashui.dev/docs/loader
import {Loader, type LoaderProps} from '../ui/loader.js';

export function LoaderDemo({kind = 'shimmer', label = 'Thinking', speed = 'normal'}: Partial<LoaderProps>) {
  return <Loader kind={kind} label={label} speed={speed} />;
}
