// The logo: a terminal's busy sign, | / - \, stopped at the slash. The marks around it are the places it has been.
const mark = ([wide, high, top], turn) => `<rect transform="rotate(${turn} 100 100)" x="${100 - wide / 2}" y="${top}" width="${wide}" height="${high}"/>`;
const bar = ([half, long], more = '') => `<rect${more} x="${100 - half}" y="${100 - long}" width="${2 * half}" height="${2 * long}"/>`;
const turns = [0, 45, 90, 135, 180, 225, 270, 315];

/** For a page, in the colours of its theme. It turns while someone points at it. Without its slash it's only the marks. */
export const dial = ({slash = true} = {}) =>
  `<svg class="dial" viewBox="6 6 188 188" aria-hidden="true">${turns.map(turn => mark([26, 28, 10], turn)).join('')}${slash ? `<g transform="rotate(45 100 100)"><g class="turn">${bar([26, 98], ' class="gap"')}${bar([17, 90], ' class="slash"')}</g></g>` : ''}</svg>`;

/** For a browser tab: thicker, on its own white, so it shows on a light tab and a dark one. */
export const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="44" fill="#FAFAFA"/><g transform="translate(24 24) scale(.76)"><g fill="#A8A8A8">${turns.filter(turn => turn % 180 !== 45).map(turn => mark([34, 34, 4], turn)).join('')}</g><rect fill="#101010" transform="rotate(45 100 100)" x="79" y="2" width="42" height="196"/></g></svg>
`;
