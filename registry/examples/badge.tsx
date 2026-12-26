// slashtui badge-demo 0.1.0 https://slashui.dev/docs/badge
import {Badge} from '../ui/badge.js';
import {Stack} from '../ui/stack.js';

export function BadgeDemo() {
  return (
    <Stack>
      {(['subtle', 'outline', 'solid'] as const).map(variant => (
        <Stack key={variant} direction="row" wrap>
          <Badge variant={variant}>beta</Badge>
          <Badge variant={variant} tone="success">live</Badge>
          <Badge variant={variant} tone="warning">slow</Badge>
          <Badge variant={variant} tone="danger">down</Badge>
        </Stack>
      ))}
    </Stack>
  );
}
