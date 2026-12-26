// slashtui divider-demo 0.1.0 https://slashui.dev/docs/divider
import {Divider} from '../ui/divider.js';
import {Stack} from '../ui/stack.js';
import {Text} from '../ui/text.js';

export function DividerDemo() {
  return (
    <Stack gap={0}>
      <Divider label="Today" />
      <Text>Stop after one retry</Text>
      <Text>Show why a payment failed</Text>
      <Divider label="Yesterday" />
      <Text>Refunds in two steps</Text>
    </Stack>
  );
}
