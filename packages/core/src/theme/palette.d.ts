import type { ColorRow, Role } from './roles.js';
type Hex = `#${string}`;
/** A theme in eleven colours. The shades between them are worked out. */
export interface ThemeColors {
    /** The background it's made for. Your app never paints it: that's the person's own. */
    background: Hex;
    /** Only for previews too. */
    text: Hex;
    muted: Hex;
    subtle: Hex;
    accent: Hex;
    success: Hex;
    warning: Hex;
    danger: Hex;
    info: Hex;
    keyword: Hex;
    string: Hex;
}
/** `share` of the way from one colour to another. */
export declare function mix(from: string, to: string, share: number): Hex;
export declare function contrast(a: string, b: string): number;
export declare const isDark: (hex: string) => boolean;
/** The closest of the 256 colours every terminal draws the same: a cube of 6 by 6 by 6, and 24 greys. */
export declare function near256(hex: string): number;
type Colors = Record<Role, ColorRow>;
/** Every shade of one bright colour. Where it can't be read as text, the text goes darker or lighter and the band keeps it. */
export declare function accentRows(accent: Hex, background: string, base: Colors): Partial<Colors>;
export declare function paletteRows(palette: ThemeColors, base: Colors): Colors;
export {};
