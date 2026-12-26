// slashtui text-demo 0.1.0 https://slashui.dev/docs/text
import {type Tone} from '@slashtui/core';
import {Stack} from '../ui/stack.js';
import {Text} from '../ui/text.js';

const tones: Tone[] = ['muted', 'accent', 'success', 'warning', 'danger', 'info', 'code', 'link'];

export function TextDemo() {
  return (
    <Stack>
      <Stack gap={0}>
        <Text bold>Say what it means, and the theme picks the colour</Text>
        {tones.map(tone => <Text key={tone} tone={tone}>{tone}</Text>)}
      </Stack>
      <Text truncate="middle" maxWidth={40}>src/checkout/payment/providers/bank/charge.ts</Text>
    </Stack>
  );
}
