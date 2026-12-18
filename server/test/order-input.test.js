const assert = require('node:assert/strict');
const test = require('node:test');
const { validateCheckout } = require('../src/order-input.js');

const customer = { name: 'Test Buyer', phone: '03000000000', address: 'Local test address', city: 'Lahore' };
const item = { slug: 'aurora', qty: 2, size: '' };
const requestId = '16c34df1-dff6-461d-9b5f-f229898c6b7b';
const body = { customer, items: [item], paymentMethod: 'cod', requestId };

test('accepts COD and uses the authenticated email and server repricing', () => {
  const result = validateCheckout({ ...body, customer: { ...customer, email: 'alternate@example.test' }, items: [{ ...item, price: 1 }] }, 'buyer@example.test');
  assert.equal(result.requestId, requestId);
  assert.equal(result.customer.email, 'buyer@example.test');
  assert.deepEqual(result.items, [item]);
});

test('rejects unstructured, invalid and oversized checkout requests', () => {
  for (const invalid of [
    { ...body, customer: { ...customer, city: 22 } },
    { ...body, items: [{ ...item, qty: 0 }] },
    { ...body, items: [{ ...item, size: {} }] },
    { ...body, items: Array(101).fill(item) },
    { ...body, paymentMethod: 'card' },
    { ...body, requestId: 'bad-id' },
  ]) assert.ok(validateCheckout(invalid, 'buyer@example.test').error);
});

test('allows existing clients that omit the retry identifier', () => {
  assert.equal(validateCheckout({ ...body, requestId: undefined }, 'buyer@example.test').requestId, null);
});
