import {useFocusable, useLayer} from '../keys/hooks.js';
import type {KeyBinding} from '../keys/router.js';
import {useViewport, type Viewport, type ViewportOptions} from './viewport.js';

export interface ScrollOptions extends ViewportOptions {
  disabled?: boolean;
  autoFocus?: boolean;
}

type Command = 'up' | 'down' | 'pageUp' | 'pageDown' | 'start' | 'end' | 'follow';

/** A window onto something longer, with its own keys. When all of it fits it takes none. */
export function useScroll({disabled = false, autoFocus, ...options}: ScrollOptions): Viewport & {focused: boolean} {
  const view = useViewport(options);
  const isLong = options.length > options.height;
  const {focused, target} = useFocusable({disabled: disabled || !isLong, autoFocus});
  const bindings: KeyBinding<Command>[] = [
    {keys: ['up', 'k'], command: 'up', description: 'scroll'},
    {keys: ['down', 'j'], command: 'down', description: 'scroll'},
    {keys: ['pageup'], command: 'pageUp', help: 'scroll by page'},
    {keys: ['pagedown', 'space'], command: 'pageDown', help: 'scroll by page'},
    {keys: ['g', 'home'], command: 'start', help: 'to the start'},
    {keys: ['G', 'end'], command: 'end', help: 'to the end'},
    ...(options.follow ? [{keys: ['f'], command: 'follow', description: view.following ? undefined : 'follow'} as const] : []),
  ];
  const run = (command: Command) => {
    if (command === 'up') view.scroll(-1);
    else if (command === 'down') view.scroll(1);
    else if (command === 'pageUp') view.page(-1);
    else if (command === 'pageDown') view.page(1);
    else if (command === 'start') view.toStart();
    else if (command === 'end') view.toEnd();
    else view.follow(true);
  };
  useLayer({active: isLong && !disabled, target, bindings, run: command => run(command as Command)});
  return {...view, focused};
}
