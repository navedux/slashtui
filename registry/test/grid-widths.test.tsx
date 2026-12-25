import {grid} from './grid.js';

for (const columns of [40, 48, 80, 120]) grid(`${columns} columns`, {size: [columns, 60]});
