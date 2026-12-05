const test = require('node:test');
const assert = require('node:assert');
const { paginate } = require('../src/pagination');

const items = ['a', 'b', 'c', 'd', 'e'];

test('page 1 returns the first page', () => {
  assert.deepStrictEqual(paginate(items, 1, 3), ['a', 'b', 'c']);
});

test('page 0 is treated as page 1', () => {
  assert.deepStrictEqual(paginate(items, 0, 3), ['a', 'b', 'c']);
});
