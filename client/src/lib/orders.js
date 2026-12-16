import { products as catalogProducts } from '../data/catalog.js';
import { withShop } from '../data/shops.js';
import { withPromo, commissionForItem } from './promo.js';

// Orders system — ek hi status vocabulary poore platform par:
// Pending (New) -> Confirmed (Processing) -> On the way (Shipped)
// -> Delivered, ya Cancelled. Buyer ko percent wala hisab nahi dikhta.
export const ORDER_FLOW = ['Pending', 'Confirmed', 'On the way', 'Delivered'];
export const ORDER_STATUSES = [...ORDER_FLOW, 'Cancelled'];
export const STATUS_LABEL = {
  Pending: 'New',
  Confirmed: 'Processing',
  'On the way': 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};
export const TRACK_STEPS = [
  ['Pending', 'Order placed'],
  ['Confirmed', 'Confirmed / Processing'],
  ['On the way', 'Shipped / On the way'],
  ['Delivered', 'Delivered'],
];
export const CANCEL_REASONS = [
  'Changed my mind', 'Ordered by mistake', 'Found a better price',
  'Delivery is too slow', 'Item is out of stock', 'Other',
];
export const RETURN_REASONS = [
  'Damaged item', 'Wrong item received', 'Item not as described',
  'Size / fit issue', 'Quality issue', 'Other',
];
export const RETURN_STATUSES = ['Pending', 'Approved', 'Rejected', 'Refund paid'];
export const RETURNS_KEY = 'jayva:returns:v1';
const day = 86400000;

export const loadReturns = () => {
  try {
    const raw = localStorage.getItem(RETURNS_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* seed below */ }
  return seedReturns();
};
export const saveReturns = (returns) => {
  try { localStorage.setItem(RETURNS_KEY, JSON.stringify(returns)); } catch { /* ignore */ }
  window.dispatchEvent(new Event('jayva:returns-changed'));
};

export const estimatedDeliveryDate = (order) => {
  if (order.status === 'Delivered') return order.deliveredAt || order.date;
  const days = Number(order.estimatedDeliveryDays ?? 4);
  return new Date(new Date(order.date).getTime() + days * day).toISOString();
};
export const formatDate = (value) => (value
  ? new Date(value).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })
  : '—');

// Demo buyer orders (buyer@jayva.pk) — har status mein ek, taake My Orders,
// Track, Cancel, Return aur History demo mein foran check ho saken.
function demoBuyerOrder(n, daysAgo, status, picks) {
  const items = picks.map(([idx, qty]) => {
    const p = withPromo(withShop(catalogProducts[idx]));
    return {
      slug: p.slug, name: p.name, image: p.image, price: p.price, qty,
      promoPercent: p.promoPercent ?? 3, shopSlug: p.shopSlug, shopName: p.shopName,
      itemStatus: status,
    };
  });
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const delivery = subtotal >= 5000 ? 0 : 250;
  return {
    orderNumber: `JV-DEMO${String(n).padStart(3, '0')}`,
    date: new Date(Date.now() - daysAgo * day).toISOString(),
    status,
    customer: {
      name: 'Demo Buyer', email: 'buyer@jayva.pk', phone: '0300-0000000',
      address: 'Demo address, Main Boulevard', city: 'Lahore',
    },
    buyerEmail: 'buyer@jayva.pk',
    items, subtotal, delivery, total: subtotal + delivery,
    payment: 'Card payment (Test mode)', paymentStatus: 'Paid (test)',
    estimatedDeliveryDays: ['Delivered', 'Cancelled'].includes(status) ? null : 4,
    customerMessage: status === 'On the way' ? 'Your parcel has been dispatched and is on its way.' : '',
    stockRestored: status === 'Cancelled',
    cancelReason: status === 'Cancelled' ? 'Changed my mind' : null,
    cancelledBy: status === 'Cancelled' ? 'buyer' : null,
    cancelledAt: status === 'Cancelled' ? new Date(Date.now() - daysAgo * day).toISOString() : null,
    deliveredAt: status === 'Delivered' ? new Date(Date.now() - daysAgo * day).toISOString() : null,
  };
}

export function seedBuyerOrders() {
  return [
    demoBuyerOrder(11, 0, 'Pending', [[0, 1]]),
    demoBuyerOrder(12, 1, 'Confirmed', [[4, 1]]),
    demoBuyerOrder(13, 2, 'On the way', [[20, 1]]),
    demoBuyerOrder(14, 6, 'Delivered', [[1, 1]]),
    demoBuyerOrder(15, 9, 'Delivered', [[21, 1]]),
    demoBuyerOrder(16, 15, 'Cancelled', [[8, 1]]),
  ];
}

export function seedReturns() {
  const order = demoBuyerOrder(14, 6, 'Delivered', [[1, 1]]);
  const items = order.items.filter((i) => i.shopSlug === 'techbazaar-pk');
  const refundAmount = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const commissionReversal = items.reduce((sum, i) => sum + commissionForItem(i), 0);
  return [{
    id: 'ret-demo-1', reference: 'JV-RET-1001', orderNumber: order.orderNumber,
    buyerEmail: 'buyer@jayva.pk', buyerName: 'Demo Buyer',
    shopSlug: 'techbazaar-pk', shopName: 'TechBazaar PK',
    items: items.map((i) => ({ ...i })),
    reason: 'Damaged item', note: 'The box was damaged; the item needs to be checked.',
    status: 'Pending', refundAmount, commissionReversal,
    payoutAdjustment: refundAmount - commissionReversal,
    payoutAdjustmentNote: 'Once approved, the net amount will be adjusted from the seller payout.',
    createdAt: new Date(Date.now() - day).toISOString(),
    decidedAt: null, decidedBy: null, decisionNote: '', refundPaidAt: null,
  }];
}

export function buildReturnRecord(order, shopSlug, reason, note, buyer) {
  const items = order.items.filter(
    (i) => i.shopSlug === shopSlug && (i.itemStatus || order.status) === 'Delivered',
  );
  const refundAmount = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const commissionReversal = items.reduce((sum, i) => sum + commissionForItem(i), 0);
  return {
    id: `ret-${Date.now().toString(36)}`,
    reference: `JV-RET-${Date.now().toString(36).toUpperCase()}`,
    orderNumber: order.orderNumber,
    buyerEmail: buyer?.email || order.customer?.email || '',
    buyerName: buyer?.name || order.customer?.name || '',
    shopSlug,
    shopName: items[0]?.shopName || shopSlug,
    items: items.map((i) => ({ ...i })),
    reason, note: note || '',
    status: 'Pending',
    refundAmount,
    commissionReversal,
    payoutAdjustment: refundAmount - commissionReversal,
    payoutAdjustmentNote: 'Once approved, the net amount will be adjusted from the seller payout.',
    createdAt: new Date().toISOString(),
    decidedAt: null, decidedBy: null, decisionNote: '', refundPaidAt: null,
  };
}
