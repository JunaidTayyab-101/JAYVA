import test from 'node:test';
import assert from 'node:assert/strict';
import { activeFlashSale } from '../src/lib/deals.js';

const settings = { flashSaleStartsAt: '2026-12-19T09:00:00+05:00', flashSaleEndsAt: '2026-12-19T11:00:00+05:00' };
test('a sale opens on its stored start, expires at its stored end, and rejects incomplete dates', () => {
  assert.equal(activeFlashSale(settings, Date.parse('2026-12-19T03:59:59Z')), null);
  assert.equal(activeFlashSale(settings, Date.parse('2026-12-19T04:00:00Z')).endsAt, Date.parse('2026-12-19T06:00:00Z'));
  assert.equal(activeFlashSale(settings, Date.parse('2026-12-19T06:00:00Z')), null);
  assert.equal(activeFlashSale({ flashSaleEndsAt: settings.flashSaleEndsAt }, 0), null);
});
