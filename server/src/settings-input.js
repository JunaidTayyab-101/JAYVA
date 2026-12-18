const allowed = ['storeName', 'tagline', 'announcement', 'deliveryFee', 'freeDeliveryOver', 'contactEmail', 'contactPhone', 'minPromoPercent', 'payoutSchedule', 'flashSaleStartsAt', 'flashSaleEndsAt'];
const dateWithZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function validateSettings(body) {
  const patch = {};
  for (const key of allowed) if (body?.[key] !== undefined) patch[key] = body[key];
  for (const key of ['deliveryFee', 'freeDeliveryOver', 'minPromoPercent']) {
    if (patch[key] === undefined) continue;
    const value = patch[key];
    const amount = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN;
    const valid = key === 'minPromoPercent'
      ? Number.isFinite(amount) && amount >= 0 && amount <= 100
      : Number.isSafeInteger(amount) && amount >= 0 && amount <= 2147483647;
    if (!valid) return { error: key === 'minPromoPercent' ? 'Minimum promoted percent must be between 0 and 100.' : 'Delivery amounts must be non-negative whole rupees.' };
    patch[key] = amount;
  }
  if (patch.payoutSchedule !== undefined && !['daily', '2days', 'weekly'].includes(patch.payoutSchedule)) {
    return { error: 'Payout schedule must be daily, 2days or weekly.' };
  }
  if (patch.flashSaleStartsAt !== undefined || patch.flashSaleEndsAt !== undefined) {
    const start = patch.flashSaleStartsAt;
    const end = patch.flashSaleEndsAt;
    if (start !== '' || end !== '') {
      if (typeof start !== 'string' || typeof end !== 'string' || !dateWithZone.test(start) || !dateWithZone.test(end)
        || !(Date.parse(start) < Date.parse(end))) {
        return { error: 'Enter a valid flash sale start and end, with the end after the start.' };
      }
      patch.flashSaleStartsAt = new Date(start).toISOString();
      patch.flashSaleEndsAt = new Date(end).toISOString();
    }
  }
  return { patch };
}

module.exports = { validateSettings };
