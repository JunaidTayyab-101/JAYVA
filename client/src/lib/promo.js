// Promoted listing model (eBay-style): the seller chooses a percent per
// listing — platform minimum 3% (Admin-set) — deducted only when the
// product sells. Higher percent = higher placement (boost/SEO ranking).
export const DEFAULT_MIN_PROMO = 3;

export const promoOf = (p) => {
  const value = Number(p?.promoPercent ?? DEFAULT_MIN_PROMO);
  return Number.isFinite(value) ? value : DEFAULT_MIN_PROMO;
};

/** Demo percents for the built-in catalogue: featured 10%, trending 5%, rest 3%. */
export const withPromo = (p) => (p.promoPercent === undefined
  ? { ...p, promoPercent: p.featured ? 10 : p.trending ? 5 : DEFAULT_MIN_PROMO }
  : p);

/**
 * Ranking comparator: in-stock first (sold-out never on top), then higher
 * promoted percent, then featured, then reviews. stockOf is optional.
 */
export function rankCompare(stockOf) {
  return (a, b) => {
    const soldOut = (p) => {
      const stock = stockOf ? stockOf(p) : (p.unlimited ? Infinity : p.stock ?? 0);
      return stock <= 0 ? 1 : 0;
    };
    return soldOut(a) - soldOut(b)
      || promoOf(b) - promoOf(a)
      || Number(b.featured) - Number(a.featured)
      || (b.reviews || 0) - (a.reviews || 0);
  };
}

/** Organic results keep in-stock products first without using the ad rate. */
export function organicCompare(stockOf) {
  return (a, b) => Number(stockOf(a) <= 0) - Number(stockOf(b) <= 0)
    || Number(Boolean(b.featured)) - Number(Boolean(a.featured))
    || (b.reviews || 0) - (a.reviews || 0);
}

export function sponsoredProduct(products, stockOf, minimum = DEFAULT_MIN_PROMO) {
  return products.filter((product) => stockOf(product) > 0 && promoOf(product) > Number(minimum))
    .sort((a, b) => promoOf(b) - promoOf(a))[0];
}

export const commissionForItem = (item) => Math.round(
  item.price * item.qty * (Number(item.promoPercent ?? DEFAULT_MIN_PROMO) / 100),
);

// Payout flow: sale money platform ke paas aata hai, platform apna percent
// kaat kar baqi seller ko deta hai — kab, ye Admin schedule decide karta hai.
export const PAYOUT_SCHEDULES = {
  daily: { days: 1, label: 'Daily (1 day after delivery)' },
  '2days': { days: 2, label: '2 days after delivery' },
  weekly: { days: 7, label: 'Weekly (7 days after delivery)' },
};
export const payoutScheduleDays = (schedule) => PAYOUT_SCHEDULES[schedule]?.days ?? 7;
export const payoutScheduleLabel = (schedule) => PAYOUT_SCHEDULES[schedule]?.label || PAYOUT_SCHEDULES.weekly.label;

/** Per-order payout: sale, katauti, seller ko kitna, due date, status. */
export function payoutInfoForOrder(order, payouts, schedule, now = Date.now()) {
  const commission = (order.items || []).reduce((sum, i) => sum + commissionForItem(i), 0);
  const net = order.itemsTotal - commission;
  const paid = (payouts || []).find(
    (pay) => pay.status === 'Paid' && (pay.orderNumbers || []).includes(order.orderNumber),
  );
  // Prefer this seller's delivery over the overall order timestamp.
  const deliveredAt = order.itemStatus === 'Delivered'
    ? order.items?.find((i) => i.deliveredAt)?.deliveredAt || order.deliveredAt || order.date
    : null;
  const deliveryTime = deliveredAt ? Date.parse(deliveredAt) : NaN;
  const dueDate = Number.isFinite(deliveryTime)
    ? new Date(deliveryTime + payoutScheduleDays(schedule) * 86400000).toISOString()
    : null;
  let payoutStatus = 'Pending';
  if (paid) payoutStatus = 'Paid';
  else if (order.itemStatus === 'Delivered' && dueDate && new Date(dueDate).getTime() <= now) payoutStatus = 'Available';
  return {
    commission, net, deliveredAt, payoutDueDate: dueDate, payoutStatus,
    payoutReference: paid?.reference || null, paidAt: paid?.paidAt || paid?.date || null,
  };
}
