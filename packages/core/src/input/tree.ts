import {useWindowRows} from '../app/width.js';
import {useFocusable} from '../keys/hooks.js';
import {useStore} from '../store.js';
import type {Tone} from '../theme/roles.js';
import {useList} from './list.js';
import {useKept} from './question.js';

export interface TreeNode {
  id: string;
  label: string;
  /** An empty list is an open folder with nothing in it. */
  children?: readonly TreeNode[];
  tone?: Tone;
  /** One character before the label. */
  icon?: string;
}

export interface TreeOptions {
  nodes: readonly TreeNode[];
  /** The app keeps what's open. */
  expandedIds?: readonly string[];
  /** What's open at the start. */
  defaultExpandedIds?: readonly string[];
  onToggle?(id: string, isOpen: boolean): void;
  /** The app keeps the pointer. */
  selectedId?: string;
  /** The pointer moved. */
  onChange?(id: string): void;
  /** Enter. */
  onSelect?(node: TreeNode): void;
  /** Rows to show at once, with "3 more" counted in. 12 when nobody says it. A low window shows fewer. */
  visibleCount?: number;
  disabled?: boolean;
  autoFocus?: boolean;
}

export interface TreeRow {
  id: string;
  node: TreeNode;
  depth: number;
  /** Undefined when there's nothing to open. */
  open: boolean | undefined;
  /** For every level around it: does something still follow there? The last one is its own. */
  follows: boolean[];
  focused: boolean;
}

export interface Tree {
  focused: boolean;
  /** The rows in view. */
  rows: TreeRow[];
  above: number;
  below: number;
  total: number;
}

type Row = Omit<TreeRow, 'focused'>;

/** Every row, open folders with what's in them. */
export function treeRows(nodes: readonly TreeNode[], isOpen: (id: string) => boolean, follows: readonly boolean[] = []): Row[] {
  return nodes.flatMap((node, i) => {
    const own = [...follows, i < nodes.length - 1];
    const open = node.children ? node.children.length === 0 || isOpen(node.id) : undefined;
    return [{id: node.id, node, depth: follows.length, open, follows: own}, ...(open && node.children ? treeRows(node.children, isOpen, own) : [])];
  });
}

function parentsOf(nodes: readonly TreeNode[], id: string, parents: readonly string[] = []): readonly string[] | undefined {
  for (const node of nodes) {
    if (node.id === id) return parents;
    const found = node.children && parentsOf(node.children, id, [...parents, node.id]);
    if (found) return found;
  }
  return undefined;
}

/** Folders inside folders. Without `onSelect`, `onToggle` or `onChange` it's a picture: all of it open, and no keys. */
export function useTree(options: TreeOptions): Tree {
  const {nodes, expandedIds, defaultExpandedIds = [], onToggle, selectedId, onChange, onSelect, visibleCount = 12, disabled = false, autoFocus} = options;
  const windowRows = useWindowRows();
  const isStill = !onSelect && !onToggle && !onChange;
  const {focused, target} = useFocusable({disabled: disabled || isStill, autoFocus});
  const [, store] = useStore((): readonly string[] => expandedIds ?? defaultExpandedIds);
  useKept(expandedIds, store.get, open => store.set(open));

  const all = isStill && !expandedIds;
  const rowsNow = () => treeRows(nodes, id => all || store.get().includes(id));
  const toggle = ({id, open}: Row) => {
    store.set(open ? store.get().filter(one => one !== id) : [...store.get(), id]);
    onToggle?.(id, !open);
  };
  const list = useList<Row>({
    rows: rowsNow,
    at: selectedId,
    // When a folder around the pointer closes, the pointer goes to that folder.
    standIn: id => parentsOf(nodes, id)?.findLast(parent => rowsNow().some(row => row.id === parent)),
    onMove: ({id}) => onChange?.(id),
    onPick: row => (onSelect ? onSelect(row.node) : hasInside(row) && toggle(row)),
    height: Math.min(visibleCount, windowRows - 4),
    target,
    active: !disabled && !isStill,
    more: [
      {keys: ['right', 'l'], command: 'open', description: 'open'},
      {keys: ['left', 'h'], command: 'close', help: 'close'},
      {keys: ['space'], command: 'toggle', help: 'open or close'},
    ],
    onMore(command, row) {
      if (!row) return;
      const inside = hasInside(row);
      if (command === 'toggle') {
        if (inside) toggle(row);
      } else if (command === 'open') {
        if (inside && !row.open) toggle(row);
        else if (inside) list.moveTo(row.node.children![0]!.id);
      } else if (inside && row.open) toggle(row);
      else list.moveTo(parentsOf(nodes, row.id)?.at(-1));
    },
  });
  return {
    focused,
    rows: list.rows.map(({row, focused: isAt}) => ({...row, focused: isAt && !isStill})),
    above: list.above,
    below: list.below,
    total: list.total,
  };
}

const hasInside = ({node}: Row) => (node.children?.length ?? 0) > 0;
