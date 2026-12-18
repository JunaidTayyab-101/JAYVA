import test from 'node:test';
import assert from 'node:assert/strict';
import { groupCartItems, planReorder, stockLevel } from '../src/lib/cart.js';

test('reorder uses current inventory and checks combined variant quantities', () => {
  const product = { slug: 'runner', name: 'Runner shoes', stock: 3, price: 500 };
  const items = [
    { slug: 'runner', size: 'EU 38', qty: 1 },
    { slug: 'runner', size: 'EU 39', qty: 2 },
    { slug: 'runner', size: 'EU 51', qty: 1 },
    { slug: 'gone', qty: 1 },
  ];
  const result = planReorder({ 'runner|EU 38': 1 }, items, { runner: product }, p => p.stock);
  assert.deepEqual(result.cart, { 'runner|EU 38': 2 });
  assert.equal(result.added, 1);
  assert.equal(result.skipped, 3);
});

test('groups existing cart lines by seller, including the platform', () => {
  const lines = [{ product: { shopSlug: 'a', shopName: 'Shop A' } }, { product: {} }, { product: { shopSlug: 'a' } }];
  const groups = groupCartItems(lines);
  assert.deepEqual(groups.map(group => [group.name, group.items.length]), [['Shop A', 2], ['JAYVA', 1]]);
});

test('inventory classifies finite thresholds and unlimited stock separately', () => {
  assert.equal(stockLevel({ stock: 0 }), 'out');
  assert.equal(stockLevel({ stock: 5 }), 'low');
  assert.equal(stockLevel({ stock: 6 }), 'in');
  assert.equal(stockLevel({ stock: 0, unlimited: true }), 'unlimited');
});
