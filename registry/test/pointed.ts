import type {TestTerminal} from '@slashtui/core/testing';

/** What's on screen, with the button in focus written the way it looks without colour: `❯ Deny`. */
export function pointed({screen, emulator: {buffer}}: Pick<TestTerminal, 'screen' | 'emulator'>): string {
  return screen()
    .map((row, y) => row.replaceAll(/◢ (.+?) ◤/g, (_, label: string, x: number) => `${buffer.active.getLine(buffer.active.baseY + y)?.getCell(x + 2)?.isBold() ? '❯' : ' '} ${label}  `))
    .join('\n');
}
