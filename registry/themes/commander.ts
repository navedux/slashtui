// slashtui theme commander 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** The blue of the file managers from the eighties. Dark only: a light terminal gets slash's light colours. */
export const theme = defineTheme({
  name: 'commander',
  palette: {
    background: '#1023A5',
    text: '#FFFFFF',
    muted: '#C9D2FF',
    subtle: '#A3B1FB',
    accent: '#FFE14A',
    success: '#7CF29B',
    warning: '#FFC061',
    danger: '#FFA3A3',
    info: '#8FE9FF',
    keyword: '#E6BCFF',
    string: '#7CF29B',
  },
});
