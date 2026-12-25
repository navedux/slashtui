import {grid} from './grid.js';

for (const columns of [40, 48, 80, 120]) grid(`${columns} columns, no colour, plain characters`, {size: [columns, 60], color: 'none', ascii: true});
