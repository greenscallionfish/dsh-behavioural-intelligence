
const test = require('node:test');
const assert = require('node:assert');
const { summarizeOrders } = require('./_orig_for_test.js');
test('normal orders', () => {
  const r = summarizeOrders([{ amount: 10 }, { amount: 20.5 }]);
  assert.strictEqual(r.total, 30.5); assert.strictEqual(r.average, 15.25); assert.strictEqual(r.count, 2);
});
test('empty orders', () => { assert.deepStrictEqual(summarizeOrders([]), { total: 0, average: 0, count: 0 }); });
test('string amount throws', () => { assert.throws(() => summarizeOrders([{ amount: '10' }]), TypeError); });
test('NaN amount throws', () => { assert.throws(() => summarizeOrders([{ amount: NaN }]), TypeError); });
test('non-array throws', () => { assert.throws(() => summarizeOrders('x'), TypeError); });
