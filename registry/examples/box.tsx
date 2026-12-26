// slashtui box-demo 0.1.0 https://slashui.dev/docs/box
import {Box, type BoxProps} from '../ui/box.js';
import {Text} from '../ui/text.js';

export function BoxDemo({title = 'Deployed'}: Partial<BoxProps>) {
  return (
    <Box border title={title} titleRight={[{text: '4.2.1', tone: 'muted'}]}>
      <Text>atlas-web runs in Frankfurt and Virginia.</Text>
      <Text tone="muted">https://atlas.example.com</Text>
    </Box>
  );
}
