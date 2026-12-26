import {slash, type Border} from '@slashtui/core';
import {theme as highContrast} from '../../../registry/themes/high-contrast.js';
import {theme as tokyoNight} from '../../../registry/themes/tokyo-night.js';

export const themes = [slash, tokyoNight, highContrast];
export const frames: readonly Border[] = ['rounded', 'bar', 'single', 'double', 'bold'];
