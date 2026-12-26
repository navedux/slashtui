// slashtui theme nord 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** For terminals that already use Nord. Dark only: a light terminal gets slash's light colours. */
export const theme = defineTheme({
  name: 'nord',
  palette: {
    background: '#2E3440',
    text: '#ECEFF4',
    muted: '#C0C8D6',
    subtle: '#949EB0',
    accent: '#88C0D0',
    success: '#A3BE8C',
    warning: '#EBCB8B',
    danger: '#EB9AA1',
    info: '#8FB2D6',
    keyword: '#C9A5C4',
    string: '#A3BE8C',
  },
});
