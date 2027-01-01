// slashui tree 0.1.0 https://slashui.dev/docs/tree
import {safeText, treeRows, truncateText, useLog, useTheme, useTree, useWidth, type TreeOptions} from '@slashtui/core';
import {Box} from './box.js';
import {Line, Text} from './text.js';

export interface TreeProps extends TreeOptions {
  /** Where a log gets it. */
  logTo?: 'stdout' | 'stderr';
}

/** Folders inside folders, or anything else inside something. Without onSelect, onToggle or onChange all of it is open. */
export function Tree({logTo = 'stdout', ...options}: TreeProps) {
  const {icons, unicode, reader} = useTheme();
  const {columns} = useWidth();
  const tree = useTree(options);
  const plain = (line = '|  ', branch = '+- ') =>
    treeRows(options.nodes, () => true).map(({node, follows}) => `${follows.slice(1, -1).map(goes => (goes ? line : '   ')).join('')}${follows.length > 1 ? branch : ''}${node.label}`).join('\n');
  // Someone who listens gets it as lines. When they can choose something in it, they hear it once it has the keys.
  const isChoice = reader && (options.onSelect ?? options.onToggle ?? options.onChange);
  if (useLog(isChoice ? undefined : {to: logTo, text: plain(), spoken: plain('   ', '   ')}) && !(isChoice && tree.focused)) return null;
  return (
    <Box flexDirection="column" flexShrink={0}>
      {tree.above > 0 && <Text tone="muted">{`  ${tree.above} more`}</Text>}
      {tree.rows.map(({node, open, follows, focused}, row) => {
        const lines = follows.slice(1).map((goes, i, all) => (i < all.length - 1 ? (goes ? `${icons.guide} ` : '  ') : `${goes ? icons.branch : icons.lastBranch} `)).join('');
        const mark = open === undefined ? '' : `${open ? icons.open : icons.closed} `;
        const icon = node.icon ? `${node.icon} ` : '';
        const isAt = focused && tree.focused; // elsewhere has the keys: the pointer stays, quietly
        const room = columns - 4 - lines.length - mark.length - icon.length;
        return (
          <Line
            key={row}
            painted={isAt && columns}
            spans={[
              {text: focused ? `${icons.pointer} ` : '  ', tone: isAt ? 'accent' : 'muted', bold: isAt},
              {text: lines, tone: 'subtle'},
              {text: mark, tone: 'muted'},
              {text: icon + truncateText(safeText(node.label), room, {position: 'middle', ascii: !unicode}), tone: isAt ? 'accent' : node.tone, bold: isAt},
            ]}
          />
        );
      })}
      {tree.below > 0 && <Text tone="muted">{`  ${tree.below} more`}</Text>}
    </Box>
  );
}
