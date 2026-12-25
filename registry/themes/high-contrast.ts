// slashtui theme high-contrast 0.1.0 https://slashui.dev/docs/themes
import {defineTheme} from '@slashtui/core';

/**
 * Only the 16 standard colours, as numbers from 0 to 15, so every colour is the one this person chose for their terminal.
 * What waits for you is bold and inverse, and has a heavy frame.
 */
export const theme = defineTheme({
  name: 'high-contrast',
  dark: {
    //              full colour      256             16 colours      no colour
    text:          [null,            null,           null,           'plain'],
    muted:         [null,            null,           null,           'plain'],
    subtle:        [null,            null,           null,           'plain'],
    accent:        ['bold inverse',  'bold inverse', 'bold inverse', 'bold inverse'],
    success:       [10,              10,             'greenBright',  'plain'],
    warning:       [11,              11,             'yellowBright', 'plain'],
    danger:        [9,               9,              'redBright',    'plain'],
    info:          [14,              14,             'cyanBright',   'plain'],
    heading:       ['bold',          'bold',         'bold',         'bold'],
    code:          [14,              14,             'cyanBright',   'plain'],
    link:          ['underline',     'underline',    'underline',    'underline'],
    user:          ['bold',          'bold',         'bold',         'bold'],
    keyword:       ['bold',          'bold',         'bold',         'bold'],
    string:        [14,              14,             'cyanBright',   'plain'],
    function:      [null,            null,           null,           'plain'],
    comment:       [null,            null,           null,           'plain'],
    addBand:       [null,            null,           null,           'plain'],
    removeBand:    [null,            null,           null,           'plain'],
    addWord:       ['underline',     'underline',    'underline',    'underline'],
    removeWord:    ['underline',     'underline',    'underline',    'underline'],
    onBand:        [null,            null,           null,           'plain'],
    selectionBand: [null,            null,           null,           'plain'],
  },
  light: {
    text:          [null,            null,           null,           'plain'],
    muted:         [null,            null,           null,           'plain'],
    subtle:        [null,            null,           null,           'plain'],
    accent:        ['bold inverse',  'bold inverse', 'bold inverse', 'bold inverse'],
    success:       [2,               2,              'green',        'plain'],
    warning:       [null,            null,           null,           'plain'], // yellow disappears on white
    danger:        [1,               1,              'red',          'plain'],
    info:          [4,               4,              'blue',         'plain'],
    heading:       ['bold',          'bold',         'bold',         'bold'],
    code:          [4,               4,              'blue',         'plain'],
    link:          ['underline',     'underline',    'underline',    'underline'],
    user:          ['bold',          'bold',         'bold',         'bold'],
    keyword:       ['bold',          'bold',         'bold',         'bold'],
    string:        [4,               4,              'blue',         'plain'],
    function:      [null,            null,           null,           'plain'],
    comment:       [null,            null,           null,           'plain'],
    addBand:       [null,            null,           null,           'plain'],
    removeBand:    [null,            null,           null,           'plain'],
    addWord:       ['underline',     'underline',    'underline',    'underline'],
    removeWord:    ['underline',     'underline',    'underline',    'underline'],
    onBand:        [null,            null,           null,           'plain'],
    selectionBand: [null,            null,           null,           'plain'],
  },
});
