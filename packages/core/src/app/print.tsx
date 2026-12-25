import {useEffect, type ReactNode} from 'react';
import {Scrollback, type Drawing} from '../history/scrollback.js';
import {renderApp, useExit, type AppOptions} from './render-app.js';
import {useSession} from './session.js';

/** One page that goes into the terminal's history, and then the app leaves. */
function Page({children}: {children: ReactNode}) {
  const {logs, reader} = useSession();
  const leave = useExit();
  // Parts write their lines in effects too, and those of the inside run first.
  useEffect(() => leave(), [leave]);
  if (logs || reader) return children;
  const draw = (): Drawing => ({blocks: [{key: 'all', node: children, end: 1}], settled: 1, done: true});
  return <Scrollback entries={[{id: 'page'}]} draw={draw} log={() => null} />;
}

/**
 * Shows something once and leaves, for a command like `atlas list`. It can be longer than the window.
 * `await print(<Table columns={columns} rows={rows} />)`
 */
export async function print(node: ReactNode, options?: AppOptions): Promise<void> {
  await renderApp(<Page>{node}</Page>, options).waitUntilExit();
}
print.Page = Page;
