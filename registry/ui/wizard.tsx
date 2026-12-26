// slashtui wizard 0.1.0 https://slashui.dev/docs/wizard
import {useLog, useSteps, useTheme, useWidth, type StepsOptions} from '@slashtui/core';
import {Fragment} from 'react';
import {Box} from './box.js';
import {CardFrame} from './card-frame.js';
import {Choices} from './choices.js';
import {Answered} from './field.js';
import {Text} from './text.js';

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
  const {reader} = useTheme();
  const isLines = useLog(undefined);
  const where = flow.review.visible ? 'Last look' : `Step ${flow.at} of ${flow.count}`;
  return (
    <Box flexDirection="column" flexShrink={0}>
      {reader && <Text>{title ? `${title}, ${where.toLowerCase()}` : where}</Text>}
      {!isLines && (
        <Box width={columns} paddingX={2} justifyContent="space-between">
          <Text bold truncate="end" maxWidth={columns - 20}>{title}</Text>
          <Text tone="muted">{where}</Text>
        </Box>
      )}
      {flow.shown.map(({key, title: label, skipped, content}) => (
        <Fragment key={key}>{skipped && !isLines ? <Answered label={label} value="skipped" /> : content}</Fragment>
      ))}
      <CardFrame decision={flow.review} title={review}>
        <Choices decision={flow.review} />
      </CardFrame>
    </Box>
  );
}
