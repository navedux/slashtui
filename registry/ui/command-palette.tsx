// slashtui command-palette 0.1.0 https://slashui.dev/docs/command-palette
import {useCapabilities, usePalette, useWidth, type PaletteOptions} from '@slashtui/core';
import {Box} from './box.js';
import {KeyHints} from './key-hints.js';
import {longestOf, OptionRows, SearchRow} from './option-rows.js';
import {Text} from './text.js';

export interface CommandPaletteProps extends PaletteOptions {
  title?: string;
  placeholder?: string;
}

/** Everything the app can do, found by typing. Opens with ctrl+k. Put it below the prompt. */
export function CommandPalette({title = 'Commands', placeholder = 'Type to search', ...options}: CommandPaletteProps) {
  const {open, rows, above, below, total, height, query, hints} = usePalette(options);
  const {rows: windowRows} = useCapabilities();
  const {name} = useWidth();
  if (!open) return null;
  const hasRoom = name !== 'compact';
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Box border={windowRows >= 12 || 'none'} focused title={title}>
        <SearchRow query={query} placeholder={placeholder} />
        {windowRows >= 16 && <Box height={1} />}
        {total === 0 && <Text tone="muted" wrap="truncate">{`  Nothing matches "${query.text}"`}</Text>}
        <OptionRows
          rows={rows.map(({id, command, heading, focused}) => ({
            id,
            label: command?.label ?? heading ?? '',
            heading: !command,
            focused,
            disabled: command?.disabled,
            ...(hasRoom && {hint: command?.hint, right: command?.shortcut}),
          }))}
          above={above}
          below={below}
          labelWidth={longestOf(options.commands.map(({label}) => label))}
          height={height - (total === 0 ? 1 : 0)}
        />
      </Box>
      {hints.length > 0 && <KeyHints hints={hints} />}
    </Box>
  );
}
