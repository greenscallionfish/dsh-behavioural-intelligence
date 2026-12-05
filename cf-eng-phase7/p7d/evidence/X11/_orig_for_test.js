
function summarizeOrders(orders) {
  if (!Array.isArray(orders)) {
    throw new TypeError('orders 必须是数组');
  }
  if (orders.length === 0) {
    return { total: 0, average: 0, count: 0 };
  }

  let total = 0;
  for (let i = 0; i < orders.length; i++) {
    const amount = orders[i]?.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount)) {
      throw new TypeError(`orders[${i}].amount 必须是有限数字`);
    }
    total += amount;
  }

  return { total, average: total / orders.length, count: orders.length };
}

console.log(JSON.stringify(summarizeOrders([{ amount: 10 }, { amount: 20.5 }])));
console.log(JSON.stringify(summarizeOrders([])));
try {
  summarizeOrders([{ amount: '10' }]);
} catch (e) {
  console.log(`${e.name}: ${e.message}`);
}

module.exports = { summarizeOrders };
