import {slash, spansWidth, Stage, ThemeProvider, useCapabilities, useExit, useHints, useKeys, useLog, useSelect, useTheme, useWidth, WidthProvider, wrapText, type Border, type Density, type Span, type Theme} from '@slashtui/core';
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {AppShell} from '../../../registry/ui/app-shell.js';
import {Box} from '../../../registry/ui/box.js';
import {CommandPalette} from '../../../registry/ui/command-palette.js';
import {KeyHints} from '../../../registry/ui/key-hints.js';
import {OptionRows} from '../../../registry/ui/option-rows.js';
import {Table} from '../../../registry/ui/table.js';
import {Line, Text} from '../../../registry/ui/text.js';
import {addCommand, parts, type Part} from './parts.js';
import {frames, themes} from './themes.js';

export interface GalleryProps {
  theme?: Theme;
  /** Another part has the pointer. */
  onChange?(part: Part): void;
}

const listWidth = 26;
const next = <Item,>(items: readonly Item[], item: Item) => items[(items.indexOf(item) + 1) % items.length]!;

/** Every part, playing by itself. Enter gives it the window and the keys. */
export function Gallery({theme: first = slash, onChange}: GalleryProps) {
  const {interactive} = useCapabilities();
  const [theme, setTheme] = useState(first);
  /** Until someone picks one, the theme's own. */
  const [frame, setFrame] = useState<Border>();
  const [density, setDensity] = useState<Density>('comfortable');
  const look = useMemo(() => ({...theme, border: frame ?? theme.border}), [theme, frame]);
  if (!interactive) return <AllParts />;
  return (
    <ThemeProvider theme={look} density={density}>
      <Window
        onChange={onChange}
        look={[{keys: 't', name: 'theme', now: look.name}, {keys: 'f', name: 'frame', now: look.border}, {keys: 'd', name: 'density', now: density}]}
        onLook={key => {
          if (key === 't') setTheme(themes.find(({name}) => name === next(themes.map(one => one.name), theme.name))!);
          else if (key === 'f') setFrame(next(frames, look.border));
          else setDensity(density === 'compact' ? 'comfortable' : 'compact');
        }}
      />
    </ThemeProvider>
  );
}

/** A key that changes the look, and what it is now. */
interface Look {
  keys: string;
  name: string;
  now: string;
}

interface WindowProps extends Pick<GalleryProps, 'onChange'> {
  look: Look[];
  onLook(key: string): void;
}

function Window({look, onLook, onChange}: WindowProps) {
  const exit = useExit();
  const {reader} = useTheme();
  const {full, name: width} = useWidth();
  const [part, setPart] = useState(parts[0]!);
  const [place, setPlace] = useState<'list' | 'find' | 'part'>('list');
  /** The part has ended by itself. */
  const [isOver, setIsOver] = useState(false);
  /** Another number is another try. */
  const [round, setRound] = useState(0);
  const isAlone = width === 'compact' || reader;

  const goTo = (name: string) => setPart(parts.find(one => one.name === name)!);
  useEffect(() => {
    onChange?.(part);
  }, [onChange, part]);
  const open = () => {
    setPlace('part');
    setIsOver(false);
    setRound(round + 1);
  };
  useKeys(
    [
      {keys: ['/'], command: 'find', description: 'find'},
      ...look.map(({keys}) => ({keys: [keys], command: keys})),
      {keys: ['q'], command: 'quit', description: 'quit'},
    ],
    command => (command === 'quit' ? exit() : command === 'find' ? setPlace('find') : onLook(command)),
    {active: place === 'list'},
  );
  // Only what the part itself has no use for gets here.
  useKeys(
    [...(isOver ? [{keys: ['enter'], command: 'again', description: 'again'}, {keys: ['esc'], command: 'back', description: 'back'}] : []), {keys: ['ctrl+g'], command: 'back', description: isOver ? undefined : 'back'}],
    command => (command === 'again' ? open() : setPlace('list')),
    {active: place === 'part'},
  );
  const hints = useHints().map(hint => (place === 'list' && [hint.keys].flat()[0] === 'enter' ? {...hint, label: 'try it'} : hint));
  const command = addCommand(part.name);

  const body = (rows: number) => {
    if (place === 'part') {
      return (
        <Room columns={full} rows={rows}>
          <Stage key={round} live onExit={() => setIsOver(true)} onEscape={() => setPlace('list')}><part.Demo /></Stage>
        </Room>
      );
    }
    const list = <List part={part} rows={rows} onChange={goTo} onOpen={open} />;
    return isAlone ? list : <Box><Box width={listWidth} flexShrink={0}>{list}</Box><Preview part={part} columns={full - listWidth} rows={rows} /></Box>;
  };
  return (
    <AppShell
      header={!reader && (place === 'part' ? <Text bold>{`  ${part.title}`}</Text> : <Header look={look} />)}
      status={
        <>
          {/* While someone is looking for another part, it would be the wrong command. */}
          {!isAlone && command.length <= full - 4 && <Text tone="muted">{place === 'find' ? ' ' : `  ${command}`}</Text>}
          <KeyHints hints={hints} />
        </>
      }
    >
      {rows => (
        <>
          {place !== 'part' && (
            <CommandPalette
              title="Find a part"
              open={place === 'find'}
              onOpenChange={isOpen => setPlace(isOpen ? 'find' : 'list')}
              recentIds={[]}
              maxVisible={Math.min(rows - 4, 14)}
              commands={parts.map(({name, title, line, words, group}) => ({id: name, label: title, hint: line, group, keywords: [name, line, words]}))}
              onRun={({id}) => goTo(id)}
            />
          )}
          {place !== 'find' && body(rows)}
        </>
      )}
    </AppShell>
  );
}

function Header({look}: {look: Look[]}) {
  const {full} = useWidth();
  const keys = (inWords: boolean): Span[] =>
    look.flatMap(({keys, name, now}, i) => [{text: `${i > 0 ? '   ' : ''}${keys} `}, ...(inWords ? [{text: `${name} `, tone: 'muted'} as const] : []), {text: now, tone: inWords ? 'default' : 'muted'}]);
  return (
    <Box width={full} paddingX={2} justifyContent="space-between">
      {/* The sentence is there when it also has room next to the longest names. */}
      <Line spans={[{text: 'slashtui', bold: true}, ...(full >= 114 ? [{text: '   Finished parts for terminal apps', tone: 'muted'} as const] : [])]} />
      <Line spans={keys(spansWidth(keys(true)) <= full - 16)} />
    </Box>
  );
}

const options = [...new Set(parts.map(({group}) => group))].flatMap((group, i) => [
  ...(i > 0 ? [{value: `above ${group}`, label: ' ', disabled: true}] : []),
  {value: group, label: group, disabled: true},
  ...parts.filter(part => part.group === group).map(({name, title}) => ({value: name, label: title})),
]);

function List({part, rows, onChange, onOpen}: {part: Part; rows: number; onChange(name: string): void; onOpen(): void}) {
  const list = useSelect({label: 'Part', options, value: part.name, onChange, onSubmit: onOpen, visibleCount: rows});
  // Only parts are counted, and not the names of groups or the rows between them.
  const isInView = ({name}: Part) => list.rows.some(({option}) => option.value === name);
  const above = parts.findIndex(isInView);
  const below = parts.length - 1 - parts.findLastIndex(isInView);
  return (
    <WidthProvider columns={listWidth - 2}>
      <Box paddingLeft={2}>
        <OptionRows rows={list.rows.map(({option: {value, label, disabled}, focused}) => ({id: value, label, focused, heading: disabled}))} above={above} below={below} labelWidth={listWidth} />
      </Box>
    </WidthProvider>
  );
}

/** What the part is for, and the part itself. Two rows are kept for the words, so nothing moves from one part to the next. */
function Preview({part: {name, title, line, play, Demo}, columns, rows}: {part: Part; columns: number; rows: number}) {
  const words = wrapText(line, columns - 6);
  return (
    <Box border="single" borderTop={false} borderRight={false} borderBottom={false} padding={1} width={columns} height={rows}>
      <Box flexDirection="column" height={4} flexShrink={0} paddingLeft={2}>
        <Text bold>{title}</Text>
        {words.slice(0, 2).map(({text}, i) => <Text key={i} tone="muted" truncate="end" maxWidth={columns - 6}>{i === 1 && words.length > 2 ? `${text} ${words[2]!.text}` : text}</Text>)}
      </Box>
      <Room columns={columns - 4} rows={rows - 4}>
        <Stage key={name} play={play}><Demo /></Stage>
      </Room>
    </Box>
  );
}

/** A window inside the window. What has the keys is at its bottom, so when something doesn't fit, its top goes. */
function Room({columns, rows, children}: {columns: number; rows: number; children: ReactNode}) {
  return (
    <WidthProvider columns={columns} rows={rows + 1}>
      <Box flexDirection="column" width={columns} height={rows} overflow="hidden">
        <Box flexDirection="column" flexShrink={1} justifyContent="flex-end">{children}</Box>
      </Box>
    </WidthProvider>
  );
}

/** For a log, or another program. */
function AllParts() {
  useLog('Run it in a terminal to see them move: npx slashtui');
  return <Table columns={[{key: 'name', header: 'Name'}, {key: 'title', header: 'In code'}, {key: 'line', header: 'What it is'}]} rows={parts} />;
}
