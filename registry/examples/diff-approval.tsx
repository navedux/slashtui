// slashtui diff-approval-demo 0.1.0 https://slashui.dev/docs/diff-approval
import {useExit} from '@slashtui/core';
import {useState} from 'react';
import {DiffApproval, type DiffDecision} from '../ui/diff-approval.js';
import {ToolCallTree} from '../ui/tool-call-tree.js';

const before = `export async function charge(cart) {
  const res = await post('/pay', cart);
  if (!res.ok) return charge(cart);
  return res.json();
}
`;
const after = before.replace('charge(cart) {', 'charge(cart, tries = 1) {').replace('if (!res.ok) return charge(cart);', 'if (!res.ok && tries > 0) return charge(cart, tries - 1);');

export function DiffApprovalDemo() {
  const exit = useExit();
  const [decision, setDecision] = useState<DiffDecision>();
  if (decision) {
    const isRejected = decision === 'reject';
    return <ToolCallTree calls={[{id: '1', name: 'Edit', summary: 'src/pay/charge.ts', status: isRejected ? 'cancelled' : 'success', changes: {added: 2, removed: 2}, result: isRejected ? 'rejected' : 'approved'}]} />;
  }
  return (
    <DiffApproval
      filename="src/pay/charge.ts"
      before={before}
      after={after}
      rule="edits in src/pay" // what "Always allow" covers
      flag="--yes"
      onDecision={next => {
        setDecision(next); // write the file here, unless it's 'reject'
        exit();
      }}
    />
  );
}
