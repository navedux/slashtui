// slashtui stack-demo 0.1.0 https://slashui.dev/docs/stack
import {Badge} from '../ui/badge.js';
import {Stack, type StackProps} from '../ui/stack.js';
import {Text} from '../ui/text.js';

const services = [
  {name: 'atlas-api', note: 'Takes payments', isLive: true},
  {name: 'atlas-web', note: 'The shop itself', isLive: true},
  {name: 'receipts', note: 'Sends receipts by email', isLive: false},
];

export function StackDemo({gap = 1}: Partial<StackProps>) {
  return (
    <Stack gap={gap}>
      {services.map(({name, note, isLive}) => (
        <Stack key={name} gap={0}>
          <Stack direction="row">
            <Text bold>{name}</Text>
            <Badge tone={isLive ? 'success' : 'danger'}>{isLive ? 'live' : 'down'}</Badge>
          </Stack>
          <Text tone="muted">{note}</Text>
        </Stack>
      ))}
    </Stack>
  );
}
