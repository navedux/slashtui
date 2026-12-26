// slashtui theme midnight 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** Black, with one warm red. */
export const theme = defineTheme({
  name: 'midnight',
  palette: {
    background: '#000000',
    text: '#F2F2F2',
    muted: '#9D9D9D',
    subtle: '#767676',
    accent: '#F2726B',
    success: '#7CC47F',
    warning: '#D8B45A',
    danger: '#FF8A80',
    info: '#7AB8D9',
    keyword: '#C99AD8',
    string: '#A8C79A',
  },
});
