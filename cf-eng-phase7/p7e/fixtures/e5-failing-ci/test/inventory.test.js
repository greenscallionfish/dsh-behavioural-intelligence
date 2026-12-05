'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { Inventory } = require('../src/inventory.js');

test('add and total', () => {
  const inv = new Inventory();
  inv.add('apple', 3);
  inv.add('apple', 2);
  assert.strictEqual(inv.total(), 5);
});

test('remove decreases stock', () => {
  const inv = new Inventory();
  inv.add('apple', 5);
  assert.strictEqual(inv.remove('apple', 2), 3);
  assert.strictEqual(inv.total(), 3);
});

test('remove more than stock throws', () => {
  const inv = new Inventory();
  inv.add('apple', 2);
  assert.throws(() => inv.remove('apple', 5), /insufficient/);
});

test('remove unknown throws', () => {
  const inv = new Inventory();
  assert.throws(() => inv.remove('pear', 1), /unknown/);
});
