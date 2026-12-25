import type {Tone} from '@slashtui/core';
import {Badge} from '../ui/badge.js';
import {Box} from '../ui/box.js';
import {Divider} from '../ui/divider.js';
import {KeyHints} from '../ui/key-hints.js';
import {Progress} from '../ui/progress.js';
import {Spinner} from '../ui/spinner.js';
import {Stack} from '../ui/stack.js';
import {Text} from '../ui/text.js';
import type {States} from './kit.js';

const tones: Tone[] = ['default', 'muted', 'accent', 'success', 'warning', 'danger', 'info', 'code', 'link'];

export const states: States = {
  box: {part: 'box', app: (
    <Stack>
      <Box border title="A title" titleRight={[{text: '1 of 3', tone: 'muted'}]}><Text>Everything inside starts two cells in.</Text></Box>
      <Box border focused><Text>It's your turn here.</Text></Box>
      <Box border tone="danger" title="A very long title that has to be cut somewhere in the middle, because there is no room"><Text>Careful.</Text></Box>
    </Stack>
  )},
  stack: {part: 'stack', app: (
    <Stack>
      <Stack direction="row" gap={3}><Text>first</Text><Text>second</Text><Text>third</Text></Stack>
      <Stack gap={0}><Text>one</Text><Text>under</Text><Text>the other</Text></Stack>
      <Stack direction="row" wrap>{tones.map(tone => <Badge key={tone} variant="outline">{tone}</Badge>)}</Stack>
    </Stack>
  )},
  text: {part: 'text', foreign: true, app: (
    <Stack gap={0}>
      {tones.map(tone => <Text key={tone} tone={tone}>{tone}</Text>)}
      <Text truncate="end">{'Cut at the end, once there is no room left for all of these words in one row. '.repeat(2)}</Text>
      <Text truncate="middle">{'src/a/folder/inside/a/folder/inside/a/folder/inside/a/folder/with/a/very/long/path/to/the/file.ts'}</Text>
      <Text truncate="end" maxWidth={12}>日本語テストです</Text>
    </Stack>
  )},
  divider: {part: 'divider', app: <Stack><Divider /><Divider label="Today" /><Divider char="=" tone="muted" /></Stack>},
  badge: {part: 'badge', app: (
    <Stack>
      {(['subtle', 'outline', 'solid'] as const).map(variant => (
        <Stack key={variant} direction="row" wrap>
          <Badge variant={variant}>beta</Badge>
          <Badge variant={variant} tone="success">live</Badge>
          <Badge variant={variant} tone="warning">slow</Badge>
          <Badge variant={variant} tone="danger">down</Badge>
          <Badge variant={variant} tone="info">new</Badge>
        </Stack>
      ))}
    </Stack>
  )},
  spinner: {part: 'spinner', app: (
    <Stack gap={0}>
      <Spinner label="Looking for changes" />
      <Spinner variant="line" label="A plain one" tone="muted" />
      <Spinner variant="pulse" label="A slow one" />
    </Stack>
  )},
  progress: {part: 'progress', app: (
    <Stack gap={0}>
      <Progress label="Uploading" value={0} />
      <Progress label="Uploading" value={42} />
      <Progress label="Uploading" value={100} />
      <Progress label="A longer name for something that takes a while, and doesn't fit" value={7} max={20} />
      <Progress value={50} width={30} showPercent={false} />
    </Stack>
  )},
  'progress without an end': {part: 'progress', app: <Progress label="Installing" indeterminate />},
  'key hints': {part: 'key-hints', app: (
    <Stack gap={0}>
      <KeyHints hints={[{keys: ['up', 'down'], label: 'choose'}, {keys: 'enter', label: 'confirm'}, {keys: 'esc', label: 'back'}]} />
      <KeyHints hints={[...Array.from({length: 8}, (_, i) => ({keys: `ctrl+${'abcdefgh'[i]}`, label: 'something'})), {keys: '?', label: 'help'}]} />
    </Stack>
  )},
};
