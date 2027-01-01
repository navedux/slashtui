import type {TestTerminal} from '@slashtui/core/testing';

/** What's on screen, with the button in focus written the way it looks without colour: `❯ Deny`. Its side says nothing, so that goes. */
export function pointed({screen, emulator: {buffer}}: Pick<TestTerminal, 'screen' | 'emulator'>): string {
  const isLit = (x: number, y: number) => {
    const cell = buffer.active.getLine(buffer.active.baseY + y)?.getCell(x);
    return cell?.isBold() && !cell.isBgDefault();
  };
  return screen()
    .map((row, y) => row.replaceAll(/(?<=^| ) {1,2}(?=\S)/g, (air, x: number) => (isLit(x + air.length - 1, y) ? '❯'.padEnd(air.length) : air)))
    .filter(row => !/^ *▀[▀ ]*$/.test(row))
    .join('\n');
}
