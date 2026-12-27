// The logo: a cat called Slash. One eye is a cursor, the other has a slash over it, at the same angle as its ear.
const head = 'M4 40L20 0 46 30H74L100 0 116 40V88L102 104H18L4 88z';
const slash = 'M91.200 29h13L78 94.500H65z';
/** Only the open eye changes. */
const eyes = {
  open: 'M28 50h15v30H28z',
  happy: 'M22 72L35.500 50 49 72 41.500 77 35.500 67.500 29.500 77z',
  shut: 'M24 66h23v8H24z',
};

/** For a page, in the colours of its theme. It's happy while someone points at it. */
export const cat = (eye = 'open') =>
  `<svg class="cat" viewBox="4 0 112 104" aria-hidden="true"><path d="${head}"/><path class="face" d="${slash}"/><path class="face eye" d="${eyes[eye]}"/><path class="face happy" d="${eyes.happy}"/></svg>`;

/** For a browser tab: black on yellow, so it shows on a light tab and a dark one. The eye is whole pixels at 16 and at 32. */
export const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#FFD21F" d="M0 0h32v32H0z"/><g transform="translate(1 3.500) scale(.25)"><path fill="#0A0A0A" d="${head}"/><path fill="#FFD21F" d="${slash}M28 50h16v32H28z"/></g></svg>
`;
