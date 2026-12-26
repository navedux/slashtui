// slashtui theme paper 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** For a light window: black on white, and nothing louder. A dark terminal gets slash's dark colours. */
export const theme = defineTheme({
  name: 'paper',
  palette: {
    background: '#FFFFFF',
    text: '#1A1A1A',
    muted: '#5E5E5E',
    subtle: '#767676',
    accent: '#1A1A1A',
    success: '#0B7A55',
    warning: '#8A5A00',
    danger: '#C0362C',
    info: '#2F5FC4',
    keyword: '#6B4FD0',
    string: '#0B7480',
  },
});
