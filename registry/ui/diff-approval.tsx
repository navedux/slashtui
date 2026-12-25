// slashtui diff-approval 0.1.0 https://slashui.dev/docs/diff-approval
import {diffLines, languageOf, safeText, useDecision, useEditor, useTheme, useViewport, type DecisionOption} from '@slashtui/core';
import {useState} from 'react';
import {Box, useInside} from './box.js';
import {CardFrame, useCardRoom} from './card-frame.js';
import {Choices, fitsInRow} from './choices.js';
import {diffRows, editTitle, logDiff, sourceOf} from './diff-view.js';
import {Line, Text} from './text.js';
import {changeCount} from './tool-call-tree.js';

export type DiffDecision = 'approve' | 'reject' | 'always';

export interface DiffApprovalProps {
  filename: string;
  /** A patch, or the text before and after. */
  patch?: string;
  before?: string;
  after?: string;
  /** What a lasting yes covers: "edits in src/pay". Without it there is no lasting choice. */
  rule?: string;
  /** Adds "Edit": the new version opens in the person's editor. Pass what comes back as `after`, and the card asks again. */
  onEdit?(after: string): void;
  /** The command line option that answers it. Logs name it. */
  flag?: string;
  onDecision(decision: DiffDecision, why?: string): void;
  /** Already answered: nothing on screen, logs print it. */
  resolved?: DiffDecision;
}

/** An edit that needs a yes. Takes the prompt's place, and gives it back. */
export function DiffApproval({filename, patch, before, after, rule, onEdit, flag, onDecision, resolved}: DiffApprovalProps) {
  const theme = useTheme();
  const openEditor = useEditor();
  const inside = useInside();
  const diff = diffLines(sourceOf({patch, before, after}), {filename, language: languageOf(filename)});
  // Unchanged lines before the first change and after the last one say nothing here.
  const change = {rows: diff.rows.filter((row, i) => row.kind !== 'gap' || (i > 0 && i < diff.rows.length - 1))};
  const lines = diffRows(change, inside, theme);

  const all: DecisionOption<DiffDecision | 'edit'>[] = [
    {value: 'approve', label: 'Approve', key: 'y'},
    {value: 'reject', label: 'Reject', key: 'n', cancels: true, asksWhy: true},
    ...(onEdit && after !== undefined ? [{value: 'edit', label: 'Edit', stays: true} as const] : []),
    ...(rule ? [{value: 'always', label: `Always allow ${safeText(rule)}`, lasting: true} as const] : []),
  ];
  // Nobody can say yes to something that can't be read.
  const options = diff.problem ? all.filter(({cancels}) => cancels) : all;
  const stacked = !fitsInRow(options.map(({label}) => label), inside);
  const {rows: height, framed} = useCardRoom(stacked ? options.length : 1);
  const id = JSON.stringify([filename, patch, before, after]);
  const view = useViewport({length: lines.length, height, id});
  const [problem, setProblem] = useState<string>();
  const edit = async () => {
    try {
      const text = await openEditor(after ?? '', filename);
      if (text !== undefined) onEdit?.(text);
      setProblem(undefined);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };
  const onDecide = (value: DiffDecision | 'edit', why?: string) => (value === 'edit' ? void edit() : onDecision(value, why));
  const log = logDiff(diff, filename) + (resolved ? `\n[ok] ${resolved === 'reject' ? 'Rejected' : 'Approved'}` : '');
  const decision = useDecision({id, options, resolved, flag, log, view, stacked, onDecide});

  const trouble = problem ?? diff.problem;
  return (
    <CardFrame decision={decision} title={editTitle(diff.files, filename)} titleRight={diff.problem ? [] : changeCount(diff, theme.icons)} framed={framed}>
      <Box flexDirection="column" marginBottom={framed ? 1 : 0}>
        {lines.slice(view.from, view.to).map((spans, i) => <Line key={view.from + i} spans={spans} />)}
        {lines.length === 0 && <Text tone="muted">Nothing changes in this file</Text>}
        {view.above + view.below > 0 && (
          <Text tone="muted">{view.below > 0 ? `${view.below} more ${view.below === 1 ? 'line' : 'lines'}` : 'That was all of it'}</Text>
        )}
      </Box>
      {trouble && <Line spans={[{text: `${theme.icons.error} `, tone: 'danger'}, {text: safeText(trouble)}]} />}
      <Choices decision={decision} stacked={stacked} />
    </CardFrame>
  );
}
