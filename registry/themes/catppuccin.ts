// slashtui theme catppuccin 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** For terminals that already use Catppuccin Mocha. Dark only: a light terminal gets slash's light colours. */
export const theme = defineTheme({
  name: 'catppuccin',
  palette: {
    background: '#1E1E2E',
    text: '#CDD6F4',
    muted: '#ADB4CF',
    subtle: '#8A8FA8',
    accent: '#CBA6F7',
    success: '#A6E3A1',
    warning: '#FAB387',
    danger: '#F38BA8',
    info: '#89B4FA',
    keyword: '#F5C2E7',
    string: '#A6E3A1',
  },
});
