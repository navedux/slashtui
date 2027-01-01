// slashui prompt-box 0.1.0 https://slashui.dev/docs/prompt-box
import {textWidth, truncateText, useCaret, useOwnHints, usePrompt, useTheme, useWidth, type Prompt, type PromptMenu, type PromptOptions, type Span} from '@slashtui/core';
import {Box, useInside} from './box.js';
import {KeyHints} from './key-hints.js';
import {Line, Text} from './text.js';

export interface PromptBoxProps extends Omit<PromptOptions, 'width'> {
  /** What to write here. Shows while it's empty. */
  placeholder?: string;
}

/** Where someone types to the agent. It always has a frame, so it's easy to find. The frame is bright when it's their turn here, and grey while the agent works. */
export function PromptBox({placeholder = 'Ask for a change', ...options}: PromptBoxProps) {
  const prompt = usePrompt({...options, width: useInside() - 2});
  const hints = useOwnHints();
  const {icons, border} = useTheme();
  if (prompt.hidden) return null; // a card is in its place
  return (
    <Box flexDirection="column" flexShrink={0}>
      {prompt.queue.map(({text}, i) => <Queued key={i} text={text} />)}
      <Box
        border={border === 'none' ? 'rounded' : border}
        focused={!options.busy && prompt.caret !== undefined}
        title={prompt.above > 0 ? `${prompt.above} more above` : undefined}
        titleRight={prompt.mode && [{text: prompt.mode.label, tone: 'muted'}]}
      >
        <Draft prompt={prompt} placeholder={placeholder} disabled={options.disabled} />
      </Box>
      {prompt.menu && <Menu menu={prompt.menu} />}
      {hints.length > 0 && <KeyHints hints={hints} />}
      {prompt.below > 0 && <Text tone="muted">{`  ${prompt.below} more below ${icons.dot} down to scroll`}</Text>}
    </Box>
  );
}

function Draft({prompt: {rows, empty, caret, leaving}, placeholder, disabled}: {prompt: Prompt; placeholder: string; disabled?: boolean}) {
  const {icons} = useTheme();
  const {columns} = useWidth();
  const box = useCaret(caret && {x: caret.x + 2, y: caret.y});
  return (
    <Box ref={box} flexDirection="column">
      {rows.map((row, i) => (
        <Text key={i} tone={disabled ? 'muted' : 'default'} wrap="truncate">
          <Text tone={caret ? 'default' : 'muted'}>{i === 0 ? `${icons.pointer} ` : '  '}</Text>
          {!empty ? row : leaving ? 'Press ctrl+c again to exit' : <Text tone="muted" truncate="end" maxWidth={columns - 2}>{placeholder}</Text>}
        </Text>
      ))}
    </Box>
  );
}

/** Written while the agent was working. It goes out when the agent is done. */
function Queued({text}: {text: string}) {
  const {icons} = useTheme();
  const {columns} = useWidth();
  return (
    <Box width={columns} paddingRight={2} justifyContent="space-between">
      <Text tone="muted" truncate="end" maxWidth={columns - 12}>{`${icons.waiting} ${text.replaceAll('\n', ' ')}`}</Text>
      <Text tone="muted">queued</Text>
    </Box>
  );
}

function Menu({menu: {kind, items, above, below, loading}}: {menu: PromptMenu}) {
  const {icons, unicode} = useTheme();
  const {columns} = useWidth();
  const longest = Math.min(Math.max(0, ...items.map(item => textWidth(item.name))), Math.floor(columns / 2));
  const cut = (text: string, width: number) => truncateText(text, width, {position: 'middle', ascii: !unicode});
  const hintWidth = columns - longest - 10; // two cells on both sides, the pointer, and a gap
  if (items.length === 0) {
    const words = loading ? `Looking${icons.cut}` : kind === 'commands' ? 'No command matches' : 'No file matches';
    return (
      <Box paddingLeft={4} marginBottom={1}>
        <Text tone="muted">{words}</Text>
      </Box>
    );
  }
  return (
    <Box flexDirection="column" paddingLeft={2} marginBottom={1}>
      {above > 0 && <Text tone="muted">{`  ${above} more`}</Text>}
      {items.map(({id, name, hint, focused}) => {
        const spans: Span[] = [{text: `${focused ? icons.pointer : ' '} ${cut(name, longest).padEnd(longest)}`, tone: focused ? 'accent' : 'default', bold: focused}];
        if (hint && hintWidth >= 8) spans.push({text: `    ${truncateText(hint, hintWidth, {ascii: !unicode})}`, tone: 'muted'});
        return <Line key={id} painted={focused && columns - 4} spans={spans} />;
      })}
      {below > 0 && <Text tone="muted">{`  ${below} more`}</Text>}
    </Box>
  );
}
