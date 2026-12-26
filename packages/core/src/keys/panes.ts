import {useSyncExternalStore} from 'react';
import {useLayer, useScope} from './hooks.js';

export interface PaneState {
  /** What has the keys is in here. */
  focused: boolean;
  /** It has the keys, or had them last: the one to show when there's room for only one. */
  current: boolean;
}

/** For what's inside `<FocusScope pane>`. */
export function usePane(): PaneState {
  const scope = useScope();
  const {router} = scope;
  useLayer({bindings: [], run() {}, extraHints: [{keys: 'tab', label: 'other side'}]});
  return {
    focused: useSyncExternalStore(router.subscribe, () => router.holdsFocus(scope)),
    current: useSyncExternalStore(router.subscribe, () => router.isCurrentPane(scope)),
  };
}
