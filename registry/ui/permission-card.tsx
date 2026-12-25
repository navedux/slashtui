// slashtui permission-card 0.1.0 https://slashui.dev/docs/permission-card
import {safeText, useDecision, useTheme, useViewport, wrapText, type DecisionOption, type Risk, type Span} from '@slashtui/core';
import {Box, useInside} from './box.js';
import {CardFrame, useCardRoom} from './card-frame.js';
import {Choices, fitsInRow} from './choices.js';
import {Text} from './text.js';

export type PermissionScope = 'once' | 'session' | 'always' | 'deny';

export interface PermissionCardProps {
  /** "Run this command?" */
  title: string;
  /** What exactly: "pnpm test charge". Always shown whole. */
  action: string;
  risk?: Risk;
  /** Where it runs, what it could change. */
  details?: string[];
  /** Which kinds of yes to offer. By default all that the risk and `rule` allow. "No" is always there. */
  scopes?: PermissionScope[];
  /** What a lasting yes covers: "pnpm test". Without it there is no lasting choice. */
  rule?: string;
  /** The command line option that answers it. Logs name it. */
  flag?: string;
  onDecision(scope: PermissionScope, why?: string): void;
  /** Already answered: nothing on screen, logs print it. */
  resolved?: PermissionScope;
}

/** Something that needs a yes before it happens. High risk starts on "no". */
export function PermissionCard({title, action, risk = 'low', details = [], scopes, rule, flag, onDecision, resolved}: PermissionCardProps) {
  const {icons} = useTheme();
  const inside = useInside();
  // Nothing hides in a command: invisible characters show as marks.
  const lines = wrapText(safeText(action, {reveal: true}), inside);
  const covers = rule && safeText(rule);
  const all: DecisionOption<PermissionScope>[] = [
    {value: 'once', label: 'Allow once', key: 'y'},
    ...(covers ? [{value: 'session', label: `Allow ${covers} for this session`, lasting: true} as const, {value: 'always', label: `Always allow ${covers}`, lasting: true} as const] : []),
    {value: 'deny', label: 'Deny', key: 'n', cancels: true, asksWhy: true},
  ];
  const options = all.filter(({value, lasting}) => value === 'deny' || ((!scopes || scopes.includes(value)) && !(risk === 'high' && lasting)));
  const stacked = !fitsInRow(options.map(({label}) => label), inside);
  const room = useCardRoom(stacked ? options.length : 1);
  const reasons = details.flatMap(detail => wrapText(safeText(detail), inside));
  // The command matters most, so the reasons only show next to all of it, or next to a good part.
  const why = room.framed && room.rows - reasons.length - 1 >= Math.min(lines.length, 3) ? reasons : [];
  const height = room.rows - (why.length > 0 ? why.length + 1 : 0);
  const id = JSON.stringify([title, action, details]);
  const view = useViewport({length: lines.length, height, id});
  const log = `${safeText(title)} ${safeText(action, {reveal: true})}${resolved ? `\n[ok] ${resolved === 'deny' ? 'Denied' : 'Allowed'}` : ''}`;
  const decision = useDecision({id, options, risk, resolved, flag, log, view, stacked, readAll: true, onDecide: onDecision});

  const level: Span[] = risk === 'low' ? [] : [{text: `${icons.warning} ${risk === 'high' ? 'High' : 'Medium'} risk`, tone: risk === 'high' ? 'danger' : 'warning'}];
  return (
    <CardFrame decision={decision} title={safeText(title)} titleRight={level} tone={risk === 'high' ? 'danger' : 'accent'} framed={room.framed}>
      <Box flexDirection="column" marginBottom={room.framed ? 1 : 0}>
        {lines.slice(view.from, view.to).map(({text, end}) => <Text key={end} bold>{text || ' '}</Text>)}
        {view.below > 0 && <Text tone="muted">{`${view.below} more ${view.below === 1 ? 'line' : 'lines'} to read first`}</Text>}
        {why.length > 0 && <Box height={1} />}
        {why.map(({text}, i) => <Text key={i} tone="muted">{text || ' '}</Text>)}
      </Box>
      <Choices decision={decision} stacked={stacked} />
    </CardFrame>
  );
}
