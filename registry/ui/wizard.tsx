// slashui wizard 0.1.0 https://slashui.dev/docs/wizard
import {spansWidth, useCapabilities, useLog, useSteps, useTheme, useWidth, type Span, type StepsOptions} from '@slashtui/core';
import {Fragment} from 'react';
import {Box} from './box.js';
import {CardFrame} from './card-frame.js';
import {Choices} from './choices.js';
import {Answered} from './field.js';
import {Line, Text} from './text.js';

export interface WizardProps<Answers extends object> extends StepsOptions<Answers> {
  /** What it's for: "New project". */
  title?: string;
  /** The question at the end, above the way back. */
  review?: string;
}

/** Questions one after the other. The answers stay above, Esc goes back, and the end asks if all of it is right. */
export function Wizard<Answers extends object>({title = '', review = 'Is this right?', ...options}: WizardProps<Answers>) {
  const flow = useSteps(options);
  const {columns} = useWidth();
  const {rows} = useCapabilities();
  const {icons, reader, unicode, draw, gap} = useTheme();
  const isLines = useLog(undefined);
  const isLast = flow.review.visible;
  const where = isLast ? 'Last look' : `Step ${flow.at} of ${flow.count}`;
  const done = isLast ? flow.count : flow.at - 1;
  // A mark for every step, as long as most of the row stays free for the title.
  const marks: Span[] = unicode && flow.count * 6 <= columns
    ? [
        {text: `${icons.success} `.repeat(done), tone: 'success'},
        {text: isLast ? '' : `${icons.current} `, tone: draw},
        {text: `${icons.waiting} `.repeat(isLast ? 0 : flow.count - flow.at), tone: 'muted'},
        {text: isLast ? ' last look' : ` ${flow.at} of ${flow.count}`, tone: 'muted'},
      ]
    : [{text: where, tone: 'muted'}];
  const air = rows >= 20 && !isLines && gap > 0 && <Box height={1} />;
  return (
    <Box flexDirection="column" flexShrink={0}>
      {reader && <Text>{title ? `${title}, ${where.toLowerCase()}` : where}</Text>}
      {!isLines && (
        <Box width={columns} paddingX={2} justifyContent="space-between">
          <Text bold truncate="end" maxWidth={columns - 6 - spansWidth(marks)}>{title}</Text>
          <Line spans={marks} />
        </Box>
      )}
      {air}
      {flow.shown.map(({key, title: label, skipped, content}, i, {length}) => (
        <Fragment key={key}>
          {i > 0 && i === length - 1 && !isLast && air}
          {skipped && !isLines ? <Answered label={label} value="skipped" /> : content}
        </Fragment>
      ))}
      {isLast && air}
      <CardFrame decision={flow.review} title={review}>
        <Choices decision={flow.review} />
      </CardFrame>
    </Box>
  );
}
