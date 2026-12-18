const test = require('node:test');
const assert = require('node:assert/strict');
const { validateSettings } = require('../src/settings-input.js');

test('validates and normalizes a scheduled deal in the store time zone', () => {
  const result = validateSettings({ flashSaleStartsAt: '2026-12-19T09:00:00+05:00', flashSaleEndsAt: '2026-12-19T11:00:00+05:00', deliveryFee: '250' });
  assert.equal(result.patch.flashSaleStartsAt, '2026-12-19T04:00:00.000Z');
  assert.equal(result.patch.deliveryFee, 250);
  assert.equal(validateSettings({ flashSaleStartsAt: '', flashSaleEndsAt: '' }).patch.flashSaleEndsAt, '');
});

test('rejects missing time zones, inverted windows and invalid money', () => {
  assert.ok(validateSettings({ flashSaleStartsAt: '2026-12-19T09:00', flashSaleEndsAt: '2026-12-19T11:00' }).error);
  assert.ok(validateSettings({ flashSaleStartsAt: '2026-12-19T11:00:00+05:00', flashSaleEndsAt: '2026-12-19T09:00:00+05:00' }).error);
  for (const value of ['abc', -1, 3.2, null, true]) assert.ok(validateSettings({ deliveryFee: value }).error);
});
