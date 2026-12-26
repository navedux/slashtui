// slashtui theme gruvbox 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** For terminals that already use Gruvbox. Dark only: a light terminal gets slash's light colours. */
export const theme = defineTheme({
  name: 'gruvbox',
  palette: {
    background: '#1D2021',
    text: '#EBDBB2',
    muted: '#C2B397',
    subtle: '#9C8D7C',
    accent: '#FE8019',
    success: '#B8BB26',
    warning: '#FABD2F',
    danger: '#FB6A55',
    info: '#83A598',
    keyword: '#D3869B',
    string: '#B8BB26',
  },
});
