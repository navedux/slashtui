// slashtui theme tokyo-night 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/** For terminals that already use Tokyo Night. Dark only: a light terminal gets slash's light colours. */
export const theme = defineTheme({
  name: 'tokyo-night',
  dark: {
    //              full colour  256   16 colours    no colour
    text:          [null,        null, null,         'plain'],
    muted:         ['#828BB8',   103,  'dim',        'dim'],
    subtle:        ['#565F89',   60,   'dim',        'dim'],
    accent:        ['#7AA2F7',   75,   'bold',       'bold'],
    success:       ['#9ECE6A',   114,  'green',      'plain'],
    warning:       ['#E0AF68',   179,  'yellow',     'plain'],
    danger:        ['#F7768E',   204,  'redBright',  'plain'],
    info:          ['#7DCFFF',   117,  'cyan',       'plain'],
    heading:       [null,        null, 'bold',       'bold'],
    code:          ['#7DCFFF',   117,  'cyan',       'plain'],
    link:          ['#7DCFFF',   117,  'underline',  'underline'],
    user:          [null,        null, 'bold',       'bold'],
    keyword:       ['#BB9AF7',   147,  'magenta',    'plain'],
    string:        ['#9ECE6A',   114,  'cyan',       'plain'],
    function:      ['#7AA2F7',   75,   'blueBright', 'plain'],
    comment:       ['#828BB8',   103,  'dim',        'dim'],
    addBand:       ['#20303B',   236,  null,         'plain'],
    removeBand:    ['#37222C',   235,  null,         'plain'],
    addWord:       ['#2C5A66',   23,   'underline',  'underline'],
    removeWord:    ['#713137',   88,   'underline',  'underline'],
    onBand:        ['#C0CAF5',   153,  null,         'plain'],
    selectionBand: ['#283457',   237,  null,         'plain'],
  },
});
