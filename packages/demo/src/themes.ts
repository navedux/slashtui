import {slash, type Border} from '@slashtui/core';
import {theme as catppuccin} from '../../../registry/themes/catppuccin.js';
import {theme as commander} from '../../../registry/themes/commander.js';
import {theme as gruvbox} from '../../../registry/themes/gruvbox.js';
import {theme as highContrast} from '../../../registry/themes/high-contrast.js';
import {theme as midnight} from '../../../registry/themes/midnight.js';
import {theme as nord} from '../../../registry/themes/nord.js';
import {theme as paper} from '../../../registry/themes/paper.js';
import {theme as phosphor} from '../../../registry/themes/phosphor.js';
import {theme as tokyoNight} from '../../../registry/themes/tokyo-night.js';

export const themes = [slash, midnight, paper, tokyoNight, catppuccin, gruvbox, nord, commander, phosphor, highContrast];
export const frames: readonly Border[] = ['none', 'rounded', 'single', 'double', 'bold', 'bar'];
