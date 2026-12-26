// slashtui theme phosphor 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** A green screen. Dark only: a light terminal gets slash's light colours. */
export const theme = defineTheme({
  name: 'phosphor',
  palette: {
    background: '#07110B',
    text: '#C3F9D3',
    muted: '#84D19D',
    subtle: '#579F71',
    accent: '#5CFF95',
    success: '#8FE3B0',
    warning: '#D8F36A',
    danger: '#FF9478',
    info: '#7BE8D0',
    keyword: '#B7F7CB',
    string: '#84D19D',
  },
});
