// slashtui divider-demo 0.1.0 https://slashui.dev/docs/divider
import {Divider, type DividerProps} from '../ui/divider.js';
import {Stack} from '../ui/stack.js';
import {Text} from '../ui/text.js';

export function DividerDemo({label = 'Today'}: Partial<DividerProps>) {
  return (
    <Stack gap={0}>
      <Divider label={label} />
      <Text>Stop after one retry</Text>
      <Text>Show why a payment failed</Text>
      <Divider label="Yesterday" />
      <Text>Refunds in two steps</Text>
    </Stack>
  );
}
