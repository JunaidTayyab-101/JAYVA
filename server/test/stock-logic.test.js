const assert = require('node:assert');
const { validateOrderItems, priceOrder } = require('../src/stock');

const catalog = [
  { slug: 'a', name: 'A', price: 1000, stock: 5 },
  { slug: 'b', name: 'B', price: 2000, stock: 0 },
  { slug: 'c', name: 'C', price: 500, stock: 0, unlimited: true },
];

// stock 5, order 3 -> OK
let r = validateOrderItems([{ slug: 'a', qty: 3 }], catalog);
assert.strictEqual(r.ok, true);
catalog[0].stock -= 3; // 2 left
// next order of 3 -> refused
r = validateOrderItems([{ slug: 'a', qty: 3 }], catalog);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.code, 'INSUFFICIENT_STOCK');
// order of 2 -> OK, 0 left
r = validateOrderItems([{ slug: 'a', qty: 2 }], catalog);
assert.strictEqual(r.ok, true);
catalog[0].stock -= 2;
// stock 0 -> no orders
r = validateOrderItems([{ slug: 'a', qty: 1 }], catalog);
assert.strictEqual(r.ok, false);
r = validateOrderItems([{ slug: 'b', qty: 1 }], catalog);
assert.strictEqual(r.ok, false);
// unlimited exempt
r = validateOrderItems([{ slug: 'c', qty: 999 }], catalog);
assert.strictEqual(r.ok, true);
// pricing: total = subtotal + delivery; free delivery on subtotal 5000+
assert.deepStrictEqual(priceOrder([{ lineTotal: 6000 }]), { subtotal: 6000, delivery: 0, total: 6000 });
assert.deepStrictEqual(priceOrder([{ lineTotal: 2000 }]), { subtotal: 2000, delivery: 250, total: 2250 });

// duplicate lines for one product are aggregated before the stock check
catalog[0].stock = 5;
r = validateOrderItems([{ slug: 'a', qty: 3 }, { slug: 'a', qty: 3 }], catalog);
assert.strictEqual(r.ok, false);
assert.strictEqual(r.code, 'INSUFFICIENT_STOCK');
r = validateOrderItems([{ slug: 'a', qty: 3 }, { slug: 'a', qty: 2 }], catalog);
assert.strictEqual(r.ok, true);
assert.strictEqual(r.lines.length, 1);
assert.strictEqual(r.lines[0].qty, 5);
// admin settings drive delivery pricing
assert.deepStrictEqual(
  priceOrder([{ lineTotal: 2000 }], { deliveryFee: 300, freeDeliveryOver: 10000 }),
  { subtotal: 2000, delivery: 300, total: 2300 },
);
assert.deepStrictEqual(
  priceOrder([{ lineTotal: 2000 }], { deliveryFee: 300, freeDeliveryOver: 1500 }),
  { subtotal: 2000, delivery: 0, total: 2000 },
);

console.log('stock-logic tests: all passed');
