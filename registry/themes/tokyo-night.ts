// slashtui theme tokyo-night 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** For terminals that already use Tokyo Night. Dark only: a light terminal gets slash's light colours. */
export const theme = defineTheme({
  name: 'tokyo-night',
  palette: {
    background: '#1A1B26',
    text: '#C0CAF5',
    muted: '#A3ADD6',
    subtle: '#7A83A8',
    accent: '#7AA2F7',
    success: '#9ECE6A',
    warning: '#E0AF68',
    danger: '#F7768E',
    info: '#7DCFFF',
    keyword: '#BB9AF7',
    string: '#9ECE6A',
  },
});
