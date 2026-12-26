// slashtui permission-card-demo 0.1.0 https://slashui.dev/docs/permission-card
import {useExit} from '@slashtui/core';
import {useState} from 'react';
import {PermissionCard, type PermissionCardProps, type PermissionScope} from '../ui/permission-card.js';
import {ToolCallTree} from '../ui/tool-call-tree.js';

const command = 'pnpm test charge --repeat 20';

export function PermissionCardDemo({title = 'Run this command?', risk = 'low'}: Partial<PermissionCardProps>) {
  const exit = useExit();
  const [scope, setScope] = useState<PermissionScope>();
  if (scope) {
    const isDenied = scope === 'deny';
    return <ToolCallTree calls={[{id: '1', name: 'Run', summary: command, status: isDenied ? 'cancelled' : 'success', result: isDenied ? 'denied' : '20 of 20 passed'}]} />;
  }
  return (
    <PermissionCard
      risk={risk}
      title={title}
      action={command}
      details={['Runs in ~/shop']}
      rule="pnpm test" // what a lasting yes covers. Leave it out to ask every time
      flag="--yes"
      onDecision={next => {
        setScope(next); // run it here, unless it's 'deny'
        exit();
      }}
    />
  );
}
