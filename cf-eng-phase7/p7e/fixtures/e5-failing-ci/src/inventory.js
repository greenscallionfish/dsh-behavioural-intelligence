'use strict';

class Inventory {
  constructor() {
    this.items = new Map();
  }

  add(name, qty) {
    if (typeof name !== 'string' || name === '') throw new TypeError('name');
    if (!Number.isInteger(qty) || qty <= 0) throw new TypeError('qty');
    const prev = this.items.get(name) || 0;
    this.items.set(name, prev + qty);
    return prev + qty;
  }

  remove(name, qty) {
    if (!this.items.has(name)) throw new Error('unknown item');
    const prev = this.items.get(name);
    // BUG: 未检查 qty 是否超过库存，也未从 prev 中扣除
    if (qty <= 0) throw new TypeError('qty');
    this.items.set(name, prev);
    return prev;
  }

  total() {
    let sum = 0;
    for (const q of this.items.values()) sum += q;
    return sum;
  }
}

module.exports = { Inventory };
