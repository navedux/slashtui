import type {ReactNode} from 'react';
import type {ScrollbackProps} from './scrollback.js';

interface PrintedBlock {
  key: string;
  node: ReactNode;
}

/** Decides what goes into history. It only ever moves forward, so a render React throws away can't repeat or undo anything. */
export class Printer<Entry extends {id: string}> {
  private readonly printed: PrintedBlock[] = [];
  /** Entries printed to their end. Kept by id, because apps empty the list on a reset, drop old entries to save memory, and take back the newest one. */
  private readonly finished = new Set<string>();
  /** How far an unfinished entry got, in its own units: characters or items, never rows. */
  private readonly parts = new Map<string, number>();

  advance(
    entries: readonly Entry[],
    draw: ScrollbackProps<Entry>['draw'],
    {width, held}: {width: number; held: boolean},
  ): {printed: PrintedBlock[]; live: PrintedBlock[]} {
    if (new Set(entries.map(({id}) => id)).size < entries.length) {
      throw new Error('Two entries have the same id. Give every entry its own, and never use its place in the list.');
    }
    const live: PrintedBlock[] = [];
    let next = entries.findLastIndex(({id}) => this.finished.has(id)) + 1;
    for (const [i, entry] of entries.entries()) {
      if (i < next) continue;
      const from = this.parts.get(entry.id) ?? 0;
      const {blocks, settled, done} = draw(entry, {width, from});
      // An unfinished entry holds back everything after it.
      const canPrint = i === next && !held;
      const count = canPrint ? settled : 0;
      for (const {node, end} of blocks.slice(0, count)) {
        this.printed.push({key: String(this.printed.length), node});
        this.parts.set(entry.id, end);
      }
      for (const {key, node} of blocks.slice(count)) live.push({key: `${entry.id}:${key}`, node});
      if (canPrint && done && count === blocks.length) {
        this.finished.add(entry.id);
        this.parts.delete(entry.id);
        next = i + 1;
      }
    }
    return {printed: [...this.printed], live};
  }
}
