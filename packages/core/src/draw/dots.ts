const bits = [[1, 2, 4, 64], [8, 16, 32, 128]] as const;

/** A picture out of small dots, two by four in a cell. In plain characters a cell is full, touched or empty. */
export function drawDots(columns: number, rows: number, isOn: (x: number, y: number) => boolean, ascii = false): string[] {
  return Array.from({length: rows}, (_, row) => {
    let line = '';
    for (let column = 0; column < columns; column++) {
      let sign = 0;
      let count = 0;
      for (let x = 0; x < 2; x++) {
        for (let y = 0; y < 4; y++) {
          if (!isOn(column * 2 + x, row * 4 + y)) continue;
          sign |= bits[x]![y]!;
          count++;
        }
      }
      line += count === 0 ? ' ' : ascii ? (count > 4 ? '#' : ':') : String.fromCodePoint(0x2800 + sign);
    }
    return line;
  });
}
