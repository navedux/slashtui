// slashtui tree-demo 0.1.0 https://slashui.dev/docs/tree
import {useExit, type TreeNode} from '@slashtui/core';
import {useState} from 'react';
import {Text} from '../ui/text.js';
import {Tree} from '../ui/tree.js';

// The id is the whole path, so what someone picks says where it is.
const files: TreeNode[] = [
  {
    id: 'src',
    label: 'src',
    children: [
      {id: 'src/pay', label: 'pay', children: [{id: 'src/pay/charge.ts', label: 'charge.ts', tone: 'warning'}, {id: 'src/pay/refund.ts', label: 'refund.ts'}]},
      {id: 'src/index.ts', label: 'index.ts'},
    ],
  },
  {id: 'test', label: 'test', children: [{id: 'test/charge.test.ts', label: 'charge.test.ts'}]},
  {id: 'package.json', label: 'package.json'},
];

/** Without onSelect all of it is open: await print(<Tree nodes={files} />) */
export function TreeDemo() {
  const exit = useExit();
  const [path, setPath] = useState<string>();
  if (path) return <Text>{`Opens ${path}`}</Text>;
  const open = ({id, children}: TreeNode) => {
    if (children) return; // a folder
    setPath(id);
    exit();
  };
  return <Tree nodes={files} defaultExpandedIds={['src']} onSelect={open} />;
}
