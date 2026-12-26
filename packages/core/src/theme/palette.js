const parts = (hex) => [1, 3, 5].map(at => Number.parseInt(hex.slice(at, at + 2), 16));
/** `share` of the way from one colour to another. */
export function mix(from, to, share) {
    const other = parts(to);
    return `#${parts(from).map((part, i) => Math.round(part + (other[i] - part) * share).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}
function luminance(hex) {
    const [r, g, b] = parts(hex).map(part => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a, b) {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
}
export const isDark = (hex) => contrast(hex, '#FFFFFF') > contrast(hex, '#000000');
const steps = [0, 95, 135, 175, 215, 255];
/** The closest of the 256 colours every terminal draws the same: a cube of 6 by 6 by 6, and 24 greys. */
export function near256(hex) {
    const wanted = parts(hex);
    const far = (color) => color.reduce((sum, part, i) => sum + (part - wanted[i]) ** 2, 0);
    const at = wanted.map(part => steps.reduce((best, step, i) => (Math.abs(step - part) < Math.abs(steps[best] - part) ? i : best), 0));
    const grey = Math.max(0, Math.min(23, Math.round((wanted.reduce((sum, part) => sum + part, 0) / 3 - 8) / 10)));
    const isGrey = far(Array(3).fill(8 + grey * 10)) < far(at.map(i => steps[i]));
    return isGrey ? 232 + grey : 16 + 36 * at[0] + 6 * at[1] + at[2];
}
/** The same in fewer colours, from the theme it stands on. */
const row = (color, base) => [color, near256(color), base[2], base[3]];
/** Every shade of one bright colour. Where it can't be read as text, the text goes darker or lighter and the band keeps it. */
export function accentRows(accent, background, base) {
    const away = isDark(background) ? '#FFFFFF' : '#000000';
    let text = accent;
    for (let share = 0.1; contrast(text, background) < 4.5 && share <= 1; share += 0.1)
        text = mix(accent, away, share);
    const colors = {
        accent: text,
        accentLow: mix(background, accent, 0.34),
        accentMid: mix(background, accent, 0.68),
        accentBand: accent,
        onAccent: contrast(accent, '#101010') >= 4.5 ? '#101010' : '#FFFFFF',
    };
    return Object.fromEntries(Object.entries(colors).map(([role, color]) => [role, row(color, base[role])]));
}
export function paletteRows(palette, base) {
    const { background, text, muted, subtle, accent, success, warning, danger, info, keyword, string } = palette;
    const colors = {
        muted, subtle, success, warning, danger, info, keyword, string,
        link: info,
        code: string,
        comment: muted,
        function: info,
        addBand: mix(background, success, 0.18),
        removeBand: mix(background, danger, 0.2),
        addWord: mix(background, success, 0.36),
        removeWord: mix(background, danger, 0.38),
        onBand: text,
        selectionBand: mix(background, text, 0.13),
        track: mix(background, text, 0.24),
    };
    return {
        ...base,
        ...Object.fromEntries(Object.entries(colors).map(([role, color]) => [role, row(color, base[role])])),
        ...accentRows(accent, background, base),
    };
}
