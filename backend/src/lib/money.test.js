import assert from 'node:assert/strict';
import { lineTotal } from './money.js';

assert.equal(lineTotal(24, 1800, 0), 43200);
assert.equal(lineTotal(1, 18500, 0), 18500);
assert.equal(lineTotal(1, -2500, 0), -2500);
assert.equal(lineTotal(2, 100, 10), 180);
assert.equal(lineTotal(1, 99.99, 0), 99.99);

console.log('money checks passed');
