const { validateSettings } = require('./settings-input.js');
const { validateCheckout } = require('./order-input.js');
const express = require('express');
const cors = require('cors');
const { clientFor, isConfigured } = require('./supabase');
const demo = require('./demoData');
const { validateOrderItems, priceOrder } = require('./stock');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim());
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || origins.includes(origin)) return cb(null, true);
    try { return cb(null, /\.vercel\.app$/.test(new URL(origin).hostname)); }
    catch { return cb(null, false); }
  },
}));
app.use(express.json({ limit: '100kb' }));

// ---------- Demo-mode mutable state (reset on restart) ----------
// Supabase mode reads/writes the real DB with the user's JWT so RLS enforces roles.
const demoProducts = demo.products.map((p) => ({ ...p }));
const demoCategories = demo.categories.map((c) => ({ ...c }));
const demoNewsletter = new Set();
const demoSettings = {
  storeName: 'JAYVA',
  tagline: 'Shop Smart. Live Better.',
  announcement: 'Free delivery across Pakistan on orders over Rs. 5,000',
  deliveryFee: 250,
  freeDeliveryOver: 5000,
  contactEmail: 'support@jayva.pk',
  contactPhone: '',
  minPromoPercent: 3, // platform minimum promoted percent per listing/sale, admin-editable
  payoutSchedule: 'weekly', // platform decides: 'daily' | '2days' | 'weekly' (Admin setting, default one week)
};
// Admin-only merchant/payment account details. This is deliberately NOT part
// of demoSettings: /api/settings is public, and an IBAN must never leak there.
// The gateway is not connected yet, so card checkout remains in test mode.
let demoPaymentMethod = {
  accountTitle: '', bankName: '', ibanOrAccountNumber: '', merchantId: '',
  gatewayConnected: false, cardMode: 'test', updatedAt: null,
};
const day = 86400000;
const CANCEL_REASONS = ['Changed my mind', 'Ordered by mistake', 'Found a better price', 'Delivery is too slow', 'Item is out of stock', 'Other'];
const RETURN_REASONS = ['Damaged item', 'Wrong item received', 'Item not as described', 'Size / fit issue', 'Quality issue', 'Other'];
const demoOrder = (n, daysAgo, status, name, city, picks, emailOverride) => {
  const items = picks.map(([idx, qty]) => {
    const p = demoProducts[idx];
    return { slug: p.slug, name: p.name, image: p.image, price: p.price, qty, promoPercent: p.promoPercent ?? 3, shopSlug: p.shopSlug, shopName: p.shopName, itemStatus: status };
  });
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const delivery = subtotal >= 5000 ? 0 : 250;
  return {
    orderNumber: `JV-DEMO${String(n).padStart(3, '0')}`,
    date: new Date(Date.now() - daysAgo * day).toISOString(),
    status,
    customer: { name, phone: '0300-0000000', address: 'Demo address, Main Boulevard', city, email: emailOverride || `${name.split(' ')[0].toLowerCase()}@example.com` },
    items, subtotal, delivery, total: subtotal + delivery,
    payment: 'Card payment (Test mode)', paymentStatus: 'Paid (test)',
    estimatedDeliveryDays: status === 'Delivered' || status === 'Cancelled' ? null : 4,
    customerMessage: status === 'On the way' ? 'Your parcel has been dispatched and is on its way.' : '',
    stockRestored: status === 'Cancelled',
    cancelReason: status === 'Cancelled' ? 'Changed my mind' : null,
    cancelledBy: status === 'Cancelled' ? 'buyer' : null,
    cancelledAt: status === 'Cancelled' ? new Date(Date.now() - daysAgo * day).toISOString() : null,
    deliveredAt: status === 'Delivered' ? new Date(Date.now() - daysAgo * day).toISOString() : null,
  };
};
const demoOrders = [
  demoOrder(8, 0, 'Pending', 'Ayesha Khan', 'Lahore', [[0, 1]]),
  demoOrder(7, 1, 'Pending', 'Bilal Ahmed', 'Karachi', [[4, 1], [20, 2]]),
  demoOrder(6, 2, 'Confirmed', 'Fatima Noor', 'Islamabad', [[12, 1]]),
  demoOrder(5, 3, 'On the way', 'Usman Tariq', 'Faisalabad', [[1, 1]]),
  demoOrder(4, 5, 'Delivered', 'Hira Shahid', 'Lahore', [[8, 2]]),
  demoOrder(3, 7, 'Delivered', 'Ali Raza', 'Multan', [[16, 1], [24, 1]]),
  demoOrder(2, 10, 'Delivered', 'Mahnoor Aslam', 'Rawalpindi', [[2, 1]]),
  demoOrder(1, 13, 'Cancelled', 'Hamza Iqbal', 'Peshawar', [[28, 1]]),
  demoOrder(9, 9, 'Delivered', 'Zainab Tariq', 'Lahore', [[1, 1]]),
  demoOrder(10, 12, 'Delivered', 'Omar Farooq', 'Karachi', [[3, 1]]),
  // Demo buyer (buyer@jayva.pk) orders across every status, taake My Orders,
  // Track, Cancel, Return aur History pehle din se nazar aayen.
  demoOrder(11, 0, 'Pending', 'Demo Buyer', 'Lahore', [[0, 1]], 'buyer@jayva.pk'),
  demoOrder(12, 1, 'Confirmed', 'Demo Buyer', 'Lahore', [[4, 1]], 'buyer@jayva.pk'),
  demoOrder(13, 2, 'On the way', 'Demo Buyer', 'Lahore', [[20, 1]], 'buyer@jayva.pk'),
  demoOrder(14, 6, 'Delivered', 'Demo Buyer', 'Lahore', [[1, 1]], 'buyer@jayva.pk'),
  demoOrder(15, 9, 'Delivered', 'Demo Buyer', 'Lahore', [[21, 1]], 'buyer@jayva.pk'),
  demoOrder(16, 15, 'Cancelled', 'Demo Buyer', 'Lahore', [[8, 1]], 'buyer@jayva.pk'),
];
const demoReturns = [];
{
  const order = demoOrders.find((o) => o.orderNumber === 'JV-DEMO014');
  const items = order.items.filter((i) => i.shopSlug === 'techbazaar-pk');
  const refundAmount = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const commissionReversal = items.reduce((sum, i) => sum + Math.round(i.price * i.qty * ((i.promoPercent ?? 3) / 100)), 0);
  demoReturns.push({
    id: 'ret-demo-1', reference: 'JV-RET-1001', orderNumber: order.orderNumber,
    buyerEmail: 'buyer@jayva.pk', buyerName: 'Demo Buyer',
    shopSlug: 'techbazaar-pk', shopName: 'TechBazaar PK', shopId: null,
    items: items.map((i) => ({ slug: i.slug, name: i.name, image: i.image, price: i.price, qty: i.qty, promoPercent: i.promoPercent ?? 3 })),
    reason: 'Damaged item', note: 'The box was damaged; the item needs to be checked.',
    status: 'Pending', refundAmount, commissionReversal,
    payoutAdjustment: refundAmount - commissionReversal,
    payoutAdjustmentNote: 'Once approved, the net amount will be adjusted from the seller payout.',
    createdAt: new Date(Date.now() - 1 * day).toISOString(),
    decidedAt: null, decidedBy: null, decisionNote: '', refundPaidAt: null,
  });
}
// Main Admin (Juanid): protected forever — nobody can delete or demote
// this account. Only the Main Admin can make/remove/delete other Admins.
const MAIN_ADMIN_EMAIL = 'myjaanjunaidtayyab756@gmail.com';
const isMainAdminEmail = (email) => String(email || '').trim().toLowerCase() === MAIN_ADMIN_EMAIL;
const demoCustomers = [
  { id: 'demo-admin', name: 'JAYVA Main Admin', email: MAIN_ADMIN_EMAIL, phone: '', city: 'Lahore', role: 'admin', isMainAdmin: true, createdAt: new Date(Date.now() - 60 * day).toISOString() },
  ...demoOrders.map((o, i) => ({
    id: `demo-customer-${i + 1}`,
    name: o.customer.name, email: o.customer.email, phone: o.customer.phone,
    city: o.customer.city, role: 'customer',
    createdAt: new Date(Date.now() - (30 - i * 3) * day).toISOString(),
  })),
];
// Demo sign-in alias; the demo session IS the Main Admin session.
const DEMO_ADMIN = { email: 'admin@jayva.pk', password: 'admin123', token: 'demo-admin-token' };

// Demo seller state. Roles are strict: a seller token is bound to ONE shop and
// can never read or write another seller's products, orders or earnings.
const demoShops = demo.shops.map((s) => ({ ...s }));
const demoSellerAccounts = [
  { email: 'seller@jayva.pk', password: 'seller123', shopSlug: 'techbazaar-pk' },
];
const demoSellerTokens = new Map(); // token -> shopSlug
// Admin deletes a rule-breaking seller's account (shop + listings gone,
// pending payout forfeited). On next login the seller sees exactly this.
const ACCOUNT_DELETED_MESSAGE = 'You broke the platform rules, so JAYVA has deleted your account.';
// Buyer accounts are separate records from seller accounts (same email may hold both).
const demoBuyerAccounts = [
  { email: 'buyer@jayva.pk', password: 'buyer123', name: 'Demo Buyer' },
];
const demoBuyerTokens = new Map(); // token -> email
// Linked session: ONE email may hold a buyer account AND a seller account
// (accounts stay separate records), but a single sign-in opens both sides.
// A linked token is accepted by the buyer gate AND the seller gate whenever
// that email actually has the matching account; sign-out kills it.
const demoLinkedTokens = new Map(); // token -> email
const buyerAccountFor = (email) => demoBuyerAccounts.find((a) => a.email === email) || null;
const sellerAccountFor = (email) => demoSellerAccounts.find((a) => a.email === email) || null;
const shopForSellerAccount = (account) => (account ? demoShops.find((shop) => shop.slug === account.shopSlug) || null : null);
function linkedPayload(email) {
  const buyer = buyerAccountFor(email);
  const seller = sellerAccountFor(email);
  const shop = seller && !seller.deleted ? shopForSellerAccount(seller) : null;
  const roles = [...(buyer ? ['customer'] : []), ...(shop ? ['seller'] : [])];
  return {
    roles,
    linked: roles.length > 1,
    buyer: buyer ? { email, name: buyer.name, role: 'customer' } : null,
    seller: shop ? { email, name: shop.ownerName, role: 'seller' } : null,
    shop: shop || null,
  };
}
function issueLinkedToken(email) {
  const token = `demo-linked-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  demoLinkedTokens.set(token, email);
  return token;
}
const SAME_PASSWORD_MESSAGE = 'This email already has an account on JAYVA. Use the same password so one sign-in opens both your buyer and seller accounts.';
// Demo payouts already paid for the OLDEST delivered TechBazaar orders, exact
// nets (sale minus each item's chosen percent), linked by order number so
// earnings can show pending -> available -> paid per order.
const demoPayouts = [];
{
  const delivered = demoOrders.filter((o) => o.status === 'Delivered'
    && o.items.some((i) => i.shopSlug === 'techbazaar-pk'));
  // Pay all but the most recent delivered order; that one stays available.
  delivered.slice(1).forEach((order, idx) => {
    const items = order.items.filter((i) => i.shopSlug === 'techbazaar-pk');
    const gross = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const commission = items.reduce((sum, i) => sum + Math.round(i.price * i.qty * ((i.promoPercent ?? 3) / 100)), 0);
    demoPayouts.push({
      id: `pay-demo-${idx + 1}`, reference: `JV-PAY-${1001 + idx}`, shopSlug: 'techbazaar-pk',
      date: new Date(new Date(order.date).getTime() + 2 * day).toISOString(),
      paidAt: new Date(new Date(order.date).getTime() + 2 * day).toISOString(),
      dueDate: new Date(new Date(order.date).getTime() + 2 * day).toISOString(),
      amount: gross - commission, gross, commission,
      method: 'Bank transfer', status: 'Paid',
      orderNumbers: [order.orderNumber],
    });
  });
}
const shopVisible = (shop) => shop && shop.status === 'approved' && !shop.vacationMode;

// Demo visitor history (clearly demo): anonymous page views only — path +
// timestamp (+ shop/product slug jab shop ya product page ho), kabhi koi
// personal data nahi. Real mode mein visits table hai.
const demoVisits = [];
{
  const genericPaths = ['/', '/products', '/categories', '/sell'];
  for (let daysAgo = 29; daysAgo >= 0; daysAgo -= 1) {
    const count = 96 + ((29 - daysAgo) * 11) % 74 + (daysAgo === 0 ? 23 : 0);
    for (let i = 0; i < count; i += 1) {
      const at = new Date(Date.now() - daysAgo * day - (i % 12) * 3600000).toISOString();
      const slot = i % 10;
      if (slot < 4) {
        demoVisits.push({ path: genericPaths[i % genericPaths.length], shopSlug: null, productSlug: null, at });
      } else if (slot < 7) {
        const shop = demoShops[(i + daysAgo) % demoShops.length];
        demoVisits.push({ path: `/shop/${shop.slug}`, shopSlug: shop.slug, productSlug: null, at });
      } else {
        const product = demoProducts[(i * 3 + daysAgo) % demoProducts.length];
        demoVisits.push({
          path: `/product/${product.slug}`,
          shopSlug: product.shopSlug || null, productSlug: product.slug, at,
        });
      }
    }
  }
}

const normalizeProduct = (row) => ({
  id: row.id,
  slug: row.slug,
  name: row.name,
  brand: row.brand,
  category: row.category_slug || row.category,
  customCategory: row.custom_category || row.customCategory || '',
  price: row.price,
  oldPrice: row.old_price ?? row.oldPrice ?? null,
  rating: Number(row.rating || 0),
  reviews: row.reviews || 0,
  stock: row.stock,
  unlimited: Boolean(row.unlimited_orders ?? row.unlimited),
  image: row.image,
  gallery: row.gallery?.length ? row.gallery : [row.image],
  featured: Boolean(row.featured),
  trending: Boolean(row.trending),
  deal: Boolean(row.deal),
  promoPercent: Number(row.promo_percent ?? row.promoPercent ?? 3),
  description: row.description || '',
  specs: row.specs || {},
  active: row.active !== false,
  shopId: row.shop_id || row.shopId || null,
  shopSlug: row.shops?.slug || row.shop_slug || row.shopSlug || null,
  shopName: row.shops?.name || row.shop_name || row.shopName || null,
});

const normalizeOrder = (row) => ({
  orderNumber: row.order_number || row.orderNumber,
  date: row.created_at || row.date,
  status: row.status,
  customer: row.customer || {},
  items: (row.order_items || row.items || []).map((i) => ({
    slug: i.product_slug || i.slug, size: i.size, name: i.name, image: i.image || '', price: i.price, qty: i.qty,
    shopId: i.shop_id || i.shopId || null,
    promoPercent: Number(i.promo_percent ?? i.promoPercent ?? 3),
    shopSlug: i.shop_slug || i.shopSlug || null,
    shopName: i.shop_name || i.shopName || null,
    itemStatus: i.item_status || i.itemStatus || row.status,
    deliveredAt: i.delivered_at || i.deliveredAt || null,
  })),
  subtotal: row.subtotal, delivery: row.delivery, total: row.total,
  payment: row.payment || 'Unknown', paymentStatus: row.payment_status || 'Pending',
  estimatedDeliveryDays: row.estimated_delivery_days ?? row.estimatedDeliveryDays ?? null,
  customerMessage: row.customer_message ?? row.customerMessage ?? '',
  stockRestored: Boolean(row.stock_restored ?? row.stockRestored),
  deliveredAt: row.delivered_at || row.deliveredAt || null,
  cancelReason: row.cancel_reason ?? row.cancelReason ?? null,
  cancelledBy: row.cancelled_by ?? row.cancelledBy ?? null,
  cancelledAt: row.cancelled_at || row.cancelledAt || null,
  buyerEmail: row.buyer_email || row.buyerEmail || row.customer?.email || null,
});

// Buyer ko percent wala hisab kabhi nahi dikhana — promoPercent hata kar bhejo.
const publicOrder = (order) => ({
  ...order,
  items: (order.items || []).map(({ promoPercent, ...item }) => item),
});

const normalizeReturn = (row) => ({
  id: row.id,
  reference: row.reference,
  orderNumber: row.order_number || row.orderNumber,
  buyerEmail: row.buyer_email || row.buyerEmail || '',
  buyerName: row.buyer_name || row.buyerName || '',
  shopId: row.shop_id || row.shopId || null,
  shopSlug: row.shop_slug || row.shopSlug || null,
  shopName: row.shop_name || row.shopName || '',
  items: row.items || [],
  reason: row.reason,
  note: row.note || '',
  status: row.status,
  refundAmount: row.refund_amount ?? row.refundAmount ?? 0,
  commissionReversal: row.commission_reversal ?? row.commissionReversal ?? 0,
  payoutAdjustment: row.payout_adjustment ?? row.payoutAdjustment ?? 0,
  payoutAdjustmentNote: row.payout_adjustment_note || row.payoutAdjustmentNote || '',
  createdAt: row.created_at || row.createdAt,
  decidedAt: row.decided_at || row.decidedAt || null,
  decidedBy: row.decided_by || row.decidedBy || null,
  decisionNote: row.decision_note || row.decisionNote || '',
  refundPaidAt: row.refund_paid_at || row.refundPaidAt || null,
});

async function fetchReturns(req) {
  if (!isConfigured) return demoReturns.map((r) => ({ ...r, items: r.items.map((i) => ({ ...i })) }));
  const { data, error } = await clientFor(req)
    .from('returns').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data.map(normalizeReturn);
}

const normalizeShop = (row) => ({
  id: row.id || null,
  slug: row.slug,
  name: row.name,
  ownerId: row.owner_id || row.ownerId || null,
  ownerName: row.owner_name || row.ownerName || '',
  email: row.email || '',
  phone: row.phone || '',
  city: row.city || '',
  category: row.category || '',
  customCategory: row.custom_category || row.customCategory || '',
  description: row.description || '',
  logo: row.logo_url || row.logo || '',
  banner: row.banner_url || row.banner || '',
  rating: Number(row.rating || 0),
  reviews: row.reviews || 0,
  followers: row.followers || 0,
  status: row.status || 'pending',
  verified: Boolean(row.verified),
  vacationMode: Boolean(row.vacation_mode ?? row.vacationMode),
  deliveryPolicy: row.delivery_policy || row.deliveryPolicy || '',
  returnsPolicy: row.returns_policy || row.returnsPolicy || '',
  payoutMethod: row.payout_method || row.payoutMethod || null,
  joined: row.created_at ? String(row.created_at).slice(0, 10) : (row.joined || ''),
});

async function fetchShops(req) {
  if (!isConfigured) return demoShops.map((s) => ({ ...s }));
  const { data, error } = await clientFor(req).from('shops').select('*').order('created_at');
  if (error) throw new Error(error.message);
  // Deleted-account tombstones stay out of every shop list.
  return data.filter((row) => row.status !== 'deleted').map(normalizeShop);
}

async function fetchCatalog(req, { includeInactive = false } = {}) {
  if (!isConfigured) {
    const visibleShops = new Set(demoShops.filter(shopVisible).map((s) => s.slug));
    return {
      categories: demoCategories.map((c) => ({ ...c })),
      shops: demoShops.map((s) => ({ ...s })),
      products: demoProducts
        .filter((p) => includeInactive || (p.active !== false && visibleShops.has(p.shopSlug)))
        .map((p) => ({ ...p })),
    };
  }
  const sb = clientFor(req);
  let query = sb.from('products').select('*, shops(slug, name, status, vacation_mode)');
  if (!includeInactive) query = query.eq('active', true);
  const [{ data: cats, error: e1 }, { data: prods, error: e2 }, shops] = await Promise.all([
    sb.from('categories').select('*').order('sort_order'),
    query,
    fetchShops(req).catch(() => []),
  ]);
  if (e1 || e2) throw new Error((e1 || e2).message);
  let products = prods.map(normalizeProduct);
  if (!includeInactive) {
    // Suspended / vacation-mode shops disappear from the storefront.
    products = products.filter((p) => !p.shopSlug || shopVisible(shops.find((s) => s.slug === p.shopSlug)));
  }
  return {
    categories: cats.map((c) => ({ slug: c.slug, name: c.name, tagline: c.tagline, image: c.image })),
    shops,
    products,
  };
}

async function fetchOrders(req) {
  if (!isConfigured) return demoOrders.map((o) => ({ ...o }));
  const { data, error } = await clientFor(req)
    .from('orders').select('*, order_items(*)').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data.map(normalizeOrder);
}

async function fetchCustomers(req) {
  if (!isConfigured) {
    return demoCustomers.map((c) => {
      const mine = demoOrders.filter((o) => o.customer.email === c.email);
      return { ...c, isMainAdmin: isMainAdminEmail(c.email), ordersCount: mine.length, totalSpent: mine.filter((o) => o.status !== 'Cancelled').reduce((n, o) => n + o.total, 0) };
    });
  }
  const [{ data: profiles, error }, orders] = await Promise.all([
    clientFor(req).from('profiles').select('*').order('created_at', { ascending: false }),
    fetchOrders(req),
  ]);
  if (error) throw new Error(error.message);
  return profiles.map((p) => {
    const mine = orders.filter((o) => (o.customer.email || '').toLowerCase() === (p.email || '').toLowerCase());
    return {
      id: p.id, name: p.name || p.email.split('@')[0], email: p.email,
      phone: p.phone || '', city: p.city || '', role: p.role, isMainAdmin: isMainAdminEmail(p.email), createdAt: p.created_at,
      ordersCount: mine.length,
      totalSpent: mine.filter((o) => o.status !== 'Cancelled').reduce((n, o) => n + o.total, 0),
    };
  });
}

async function fetchVisits(req) {
  if (!isConfigured) return demoVisits.map((v) => ({ ...v }));
  const { data, error } = await clientFor(req)
    .from('visits').select('path, shop_slug, product_slug, created_at')
    .order('created_at', { ascending: false }).limit(100000);
  if (error) throw new Error(error.message);
  return data.map((r) => ({
    path: r.path, shopSlug: r.shop_slug || null, productSlug: r.product_slug || null, at: r.created_at,
  }));
}

function visitorStats(visits) {
  const keyOf = (d) => new Date(d).toISOString().slice(0, 10);
  const todayKey = keyOf(Date.now());
  const last7Start = Date.now() - 6 * day;
  const last14Days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * day);
    const key = keyOf(d);
    return {
      date: key,
      label: d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
      visitors: visits.filter((v) => keyOf(v.at) === key).length,
    };
  });
  return {
    today: visits.filter((v) => keyOf(v.at) === todayKey).length,
    last7Days: visits.filter((v) => new Date(v.at).getTime() >= new Date(keyOf(last7Start)).getTime()).length,
    total: visits.length,
    last14Days,
  };
}

// Per-shop visitors: shop page + us shop ke product pages ke anonymous
// views. Product views usi ka hissa hain (productSlug wali rows).
function shopVisitorStats(visits, shopSlug, products = []) {
  const mine = visits.filter((v) => v.shopSlug === shopSlug);
  const productViewsOnly = mine.filter((v) => v.productSlug);
  const summarize = (rows) => {
    const keyOf = (d) => new Date(d).toISOString().slice(0, 10);
    const todayKey = keyOf(Date.now());
    const last7Start = new Date(keyOf(Date.now() - 6 * day)).getTime();
    return {
      today: rows.filter((v) => keyOf(v.at) === todayKey).length,
      last7Days: rows.filter((v) => new Date(v.at).getTime() >= last7Start).length,
      total: rows.length,
    };
  };
  const byProduct = new Map();
  for (const v of productViewsOnly) byProduct.set(v.productSlug, (byProduct.get(v.productSlug) || 0) + 1);
  const nameOf = (slug) => products.find((p) => p.slug === slug)?.name || slug;
  const imageOf = (slug) => products.find((p) => p.slug === slug)?.image || '';
  return {
    ...summarize(mine),
    shopPageViews: summarize(mine.filter((v) => !v.productSlug)),
    productViews: summarize(productViewsOnly),
    topProducts: [...byProduct.entries()]
      .map(([slug, views]) => ({ slug, name: nameOf(slug), image: imageOf(slug), views }))
      .sort((a, b) => b.views - a.views).slice(0, 5),
  };
}

// Seller ki current shop: suspended purani shop ke baad nayi shop ban sakti
// hai, is liye sab se nayi non-suspended shop pehle milti hai.
async function fetchOwnShop(sb, userId) {
  const { data } = await sb.from('shops').select('*').eq('owner_id', userId)
    .order('created_at', { ascending: false });
  if (!data?.length) return null;
  return data.find((row) => row.status !== 'suspended') || data[0];
}

async function requireUser(req, res, next) {
  if (!isConfigured) return res.status(401).json({ error: 'Sign-in requires Supabase to be configured on the server.' });
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Please sign in first.' });
  const { data, error } = await clientFor(req).auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  req.user = data.user;
  next();
}

// Buyer gate — buyer aur seller accounts bilkul alag hain.
// No token -> 401. Seller/admin token -> 403.
async function requireBuyer(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Buyer sign-in required.' });
  if (!isConfigured) {
    if (token === DEMO_ADMIN.token || demoSellerTokens.has(token) || token.startsWith('demo-seller')) {
      return res.status(403).json({ error: 'This account is not a buyer. Buyer and seller accounts are separate.' });
    }
    // Linked session (same email, buyer + seller accounts) opens buyer side too.
    const email = demoBuyerTokens.get(token) || demoLinkedTokens.get(token);
    if (!email) return res.status(401).json({ error: 'Invalid buyer session. Please sign in again.' });
    if (!buyerAccountFor(email)) {
      return res.status(403).json({ error: 'No buyer account for this email yet. Create a buyer account with the same email — one sign-in will open both.' });
    }
    const account = demoBuyerAccounts.find((a) => a.email === email);
    req.buyer = { email, name: account?.name || email, role: 'customer' };
    return next();
  }
  const sb = clientFor(req);
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  const { data: profile } = await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
  // Linked accounts: one auth identity may be buyer AND seller (is_buyer flag).
  if (!(profile?.role === 'customer' || profile?.is_buyer)) {
    return res.status(403).json({ error: 'No buyer account for this email yet. Create a buyer account with the same email — one sign-in will open both.' });
  }
  req.user = data.user;
  req.buyer = { id: data.user.id, email: profile.email || data.user.email, name: profile.name || data.user.email, role: 'customer' };
  return next();
}

// Admin gate: demo token in demo mode; real JWT + profiles.role='admin' in Supabase mode.
async function requireAdmin(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Admin sign-in required.' });
  if (!isConfigured) {
    if (token !== DEMO_ADMIN.token) return res.status(401).json({ error: 'Invalid admin session. Please sign in again.' });
    req.admin = { id: 'demo-admin', email: MAIN_ADMIN_EMAIL, name: 'JAYVA Main Admin', role: 'admin', isMainAdmin: true };
    return next();
  }
  const sb = clientFor(req);
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  const { data: profile } = await sb.from('profiles').select('role,name,email').eq('id', data.user.id).maybeSingle();
  if (profile?.role !== 'admin') return res.status(403).json({ error: 'This account does not have admin access.' });
  req.user = data.user;
  req.admin = { id: data.user.id, email: profile.email || data.user.email, name: profile.name || 'Admin', role: 'admin', isMainAdmin: isMainAdminEmail(profile.email || data.user.email) };
  return next();
}

// Seller gate — strict role enforcement.
// No token -> 401. Buyer/admin/unknown-role token -> 403. A seller token is
// bound to exactly one shop; every seller query is scoped to that shop.
async function requireSeller(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Seller sign-in required.' });
  if (!isConfigured) {
    if (token === DEMO_ADMIN.token || token.startsWith('demo-buyer') || demoBuyerTokens.has(token)) {
      return res.status(403).json({ error: 'This account is not a seller. Open a shop to access the Seller Centre.' });
    }
    // Linked session (same email, buyer + seller accounts) opens seller side too.
    const linkedEmail = demoLinkedTokens.get(token);
    const shopSlug = demoSellerTokens.get(token)
      || (linkedEmail ? sellerAccountFor(linkedEmail)?.shopSlug : null);
    if (!shopSlug) {
      if (linkedEmail) return res.status(403).json({ error: 'No seller account for this email yet. Open a shop with the same email — one sign-in will open both.' });
      return res.status(401).json({ error: 'Invalid seller session. Please sign in again.' });
    }
    if (linkedEmail && sellerAccountFor(linkedEmail)?.deleted) {
      return res.status(403).json({ error: ACCOUNT_DELETED_MESSAGE, code: 'ACCOUNT_DELETED' });
    }
    const shop = demoShops.find((s) => s.slug === shopSlug);
    if (!shop) return res.status(403).json({ error: 'No shop found for this seller account.' });
    req.seller = { email: shop.email, name: shop.ownerName, role: 'seller', shopSlug };
    req.shop = shop;
    return next();
  }
  const sb = clientFor(req);
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  const { data: profile } = await sb.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
  if (profile?.role === 'admin') return res.status(403).json({ error: 'Admin accounts use the Admin Panel, not the Seller Centre.' });
  // Linked accounts: owning a shop (or is_seller) is enough — the same auth
  // identity may also be a buyer, no second login for the seller side.
  const shopRow = await fetchOwnShop(sb, data.user.id);
  if (!shopRow) return res.status(403).json({ error: 'No shop found for this account. Open a shop first.' });
  if (shopRow.status === 'deleted') return res.status(403).json({ error: ACCOUNT_DELETED_MESSAGE, code: 'ACCOUNT_DELETED' });
  req.user = data.user;
  req.seller = { id: data.user.id, email: profile?.email || data.user.email, name: profile?.name || shopRow.owner_name, role: 'seller', shopSlug: shopRow.slug };
  req.shop = normalizeShop(shopRow);
  return next();
}

const wrap = (fn) => (req, res) => fn(req, res).catch((err) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const slugify = (text) => String(text || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Promoted ranking (eBay-style): the seller chooses a percent per listing
// (minimum set by Admin, default 3%). Higher percent = higher placement in
// default/search/category/homepage ordering. Sold-out never ranks on top.
const promoOf = (p) => Number(p.promoPercent ?? 3);
const rankCompare = (a, b) =>
  Number(!a.unlimited && a.stock <= 0) - Number(!b.unlimited && b.stock <= 0)
  || promoOf(b) - promoOf(a)
  || Number(b.featured) - Number(a.featured)
  || b.reviews - a.reviews;

// ---------- Public API ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'jayva-api', mode: isConfigured ? 'supabase' : 'demo', time: new Date().toISOString() });
});

app.get('/api/categories', wrap(async (req, res) => {
  const { categories } = await fetchCatalog(req);
  res.json({ categories });
}));

app.get('/api/products', wrap(async (req, res) => {
  const { products, shops } = await fetchCatalog(req);
  const { category, brand, search, minPrice, maxPrice, inStock, sort = 'featured' } = req.query;
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(200, Math.max(1, parseInt(req.query.limit || '48', 10)));
  let list = products.filter((p) => {
    if (category && p.category !== category) return false;
    if (brand && p.brand !== brand) return false;
    if (minPrice && p.price < Number(minPrice)) return false;
    if (maxPrice && p.price > Number(maxPrice)) return false;
    if (inStock === 'true' && !p.unlimited && p.stock <= 0) return false;
    if (search && !`${p.name} ${p.brand} ${p.category}`.toLowerCase().includes(String(search).toLowerCase())) return false;
    return true;
  });
  const by = {
    'price-asc': (a, b) => a.price - b.price,
    'price-desc': (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
    name: (a, b) => a.name.localeCompare(b.name),
    featured: rankCompare,
  };
  list = [...list].sort(by[sort] || by.featured);
  const total = list.length;
  res.json({ products: list.slice((page - 1) * limit, page * limit), shops: (shops || []).filter(shopVisible), total, page, limit, pages: Math.ceil(total / limit), source: isConfigured ? 'live' : 'demo' });
}));

app.get('/api/products/:slug', wrap(async (req, res) => {
  const { products } = await fetchCatalog(req);
  const product = products.find((p) => p.slug === req.params.slug);
  if (!product) return res.status(404).json({ error: 'Product not found.' });
  res.json({ product, related: products.filter((p) => p.category === product.category && p.slug !== product.slug).sort(rankCompare) });
}));

app.get('/api/shops', wrap(async (req, res) => {
  const shops = await fetchShops(req);
  res.json({ shops: shops.filter(shopVisible) });
}));

app.get('/api/shops/:slug', wrap(async (req, res) => {
  const shops = await fetchShops(req);
  const shop = shops.find((s) => s.slug === req.params.slug);
  if (!shop || shop.status === 'suspended') return res.status(404).json({ error: 'Shop not found.' });
  const { products } = await fetchCatalog(req);
  res.json({ shop, products: products.filter((p) => p.shopSlug === shop.slug).sort(rankCompare) });
}));

// Anonymous visitor beacon: sirf page path + time (+ shop/product slug),
// koi personal data nahi. Shop page par shopSlug, product page par
// productSlug aata hai; product se shop server khud resolve karta hai.
app.post('/api/track', wrap(async (req, res) => {
  const path = String(req.body?.path || '/').slice(0, 200);
  if (!path.startsWith('/')) return res.status(400).json({ error: 'Path must start with /.' });
  // Path se bhi slug nikal lo agar client ne alag se na bheja ho.
  const shopFromPath = path.match(/^\/shop\/([a-z0-9-]+)/)?.[1] || null;
  const productFromPath = path.match(/^\/product\/([a-z0-9-]+)/)?.[1] || null;
  let shopSlug = String(req.body?.shopSlug || shopFromPath || '').trim() || null;
  const productSlug = String(req.body?.productSlug || productFromPath || '').trim() || null;
  if (shopSlug && !/^[a-z0-9-]+$/.test(shopSlug)) return res.status(400).json({ error: 'Invalid shop slug.' });
  if (productSlug && !/^[a-z0-9-]+$/.test(productSlug)) return res.status(400).json({ error: 'Invalid product slug.' });

  const [shops, { products }] = await Promise.all([
    fetchShops(req), fetchCatalog(req, { includeInactive: true }),
  ]);
  if (productSlug) {
    const product = products.find((p) => p.slug === productSlug);
    if (!product) return res.status(400).json({ error: 'Product not found for tracking.' });
    if (shopSlug && product.shopSlug && shopSlug !== product.shopSlug) {
      return res.status(400).json({ error: 'Product does not belong to this shop.' });
    }
    shopSlug = product.shopSlug || shopSlug;
  }
  if (shopSlug && !shops.some((shop) => shop.slug === shopSlug)) {
    return res.status(400).json({ error: 'Shop not found for tracking.' });
  }
  if (isConfigured) {
    const { error } = await clientFor(req).from('visits')
      .insert({ path, shop_slug: shopSlug, product_slug: productSlug });
    if (error) throw new Error(error.message);
  } else {
    demoVisits.push({ path, shopSlug, productSlug, at: new Date().toISOString() });
  }
  res.status(201).json({ ok: true, shopSlug, productSlug });
}));

app.post('/api/orders', requireBuyer, wrap(async (req, res) => {
  if (!isConfigured) return res.status(503).json({ error: 'Checkout is unavailable until order storage is connected.' });
  const { customer, items, requestId, error: validationError } = validateCheckout(req.body, req.buyer.email);
  if (validationError) return res.status(400).json({ error: validationError });
  const args = { p_customer: customer, p_items: items };
  const { data, error } = requestId
    ? await clientFor(req).rpc('place_order_once', { ...args, p_request_id: requestId })
    : await clientFor(req).rpc('place_order', { ...args, p_payment: 'Cash on delivery' });
  if (error) {
    if (error.code === 'PGRST202' || error.code === '42883') {
      return res.status(503).json({ error: 'Checkout is temporarily unavailable. Your cart is saved.' });
    }
    if (error.message === 'CHECKOUT_REQUEST_MISMATCH') {
      return res.status(409).json({ error: 'This checkout attempt has changed. Check My Orders before trying again.' });
    }
    const insufficient = /INSUFFICIENT_STOCK/.test(error.message);
    return res.status(insufficient ? 409 : 400).json({ error: error.message.replace(/^INSUFFICIENT_STOCK:\d+:/, 'Not enough stock for ') });
  }
  res.status(201).json({ order: data });
}));

// ---------- Buyer orders: My Orders, Details, Track, Cancel, Returns ----------
const orderCounts = (orders) => ({
  All: orders.length,
  Pending: orders.filter((o) => o.status === 'Pending').length,
  Confirmed: orders.filter((o) => o.status === 'Confirmed').length,
  'On the way': orders.filter((o) => o.status === 'On the way').length,
  Delivered: orders.filter((o) => o.status === 'Delivered').length,
  Cancelled: orders.filter((o) => o.status === 'Cancelled').length,
  History: orders.filter((o) => ['Delivered', 'Cancelled'].includes(o.status)).length,
});

async function buyerOrders(req) {
  if (!isConfigured) {
    return demoOrders
      .filter((o) => (o.buyerEmail || o.customer.email || '').toLowerCase() === req.buyer.email)
      .map((o) => ({ ...o, items: o.items.map((i) => ({ ...i })) }));
  }
  const { data, error } = await clientFor(req)
    .from('orders').select('*, order_items(*)')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data.map(normalizeOrder);
}

async function findBuyerOrder(req, res) {
  const orders = await buyerOrders(req);
  const mine = orders.find((o) => o.orderNumber === req.params.orderNumber);
  if (mine) return mine;
  res.status(404).json({ error: 'Order not found.' });
  return null;
}

app.get('/api/orders', requireBuyer, wrap(async (req, res) => {
  const orders = await buyerOrders(req);
  const status = String(req.query.status || '');
  const list = !status || status === 'All' ? orders
    : status === 'History' ? orders.filter((o) => ['Delivered', 'Cancelled'].includes(o.status))
    : orders.filter((o) => o.status === status);
  res.json({ orders: list.map(publicOrder), counts: orderCounts(orders) });
}));

app.get('/api/orders/:orderNumber', requireBuyer, wrap(async (req, res) => {
  const order = await findBuyerOrder(req, res);
  if (!order) return;
  const returns = (await fetchReturns(req)).filter((r) => r.orderNumber === order.orderNumber);
  res.json({ order: publicOrder(order), returns });
}));

app.post('/api/orders/:orderNumber/cancel', requireBuyer, wrap(async (req, res) => {
  const reason = String(req.body?.reason || '').trim();
  if (!CANCEL_REASONS.includes(reason)) {
    return res.status(400).json({ error: 'Please select a cancellation reason.', reasons: CANCEL_REASONS });
  }
  const order = await findBuyerOrder(req, res);
  if (!order) return;
  // Buyer sirf New/Pending order cancel kar sakta hai — Processing shuru
  // ho jaye, shipped ya delivered ho to cancel refuse.
  if (order.status !== 'Pending' || order.items.some((i) => (i.itemStatus || order.status) !== 'Pending')) {
    return res.status(409).json({
      error: `This order is already ${order.status} and can no longer be cancelled.`,
      code: 'ORDER_NOT_CANCELLABLE',
    });
  }
  if (!isConfigured) {
    const live = demoOrders.find((o) => o.orderNumber === order.orderNumber);
    if (!live.stockRestored) {
      for (const item of live.items) {
        const product = demoProducts.find((x) => x.slug === item.slug);
        if (product && !product.unlimited && !item.stockRestored) product.stock += item.qty;
        item.stockRestored = true;
      }
      live.stockRestored = true;
    }
    live.status = 'Cancelled';
    live.cancelReason = reason;
    live.cancelledBy = 'buyer';
    live.cancelledAt = new Date().toISOString();
    for (const item of live.items) item.itemStatus = 'Cancelled';
    return res.json({ order: publicOrder({ ...live, items: live.items.map((i) => ({ ...i })) }) });
  }
  const { data, error } = await clientFor(req).rpc('cancel_order_by_buyer', {
    p_order_number: order.orderNumber, p_reason: reason,
  });
  if (error) {
    const notCancellable = /ORDER_NOT_CANCELLABLE/.test(error.message);
    return res.status(notCancellable ? 409 : 400).json({ error: error.message, ...(notCancellable ? { code: 'ORDER_NOT_CANCELLABLE' } : {}) });
  }
  const fresh = (await buyerOrders(req)).find((o) => o.orderNumber === order.orderNumber);
  res.json({ order: publicOrder(fresh || data) });
}));

app.get('/api/returns', requireBuyer, wrap(async (req, res) => {
  const returns = (await fetchReturns(req))
    .filter((r) => (r.buyerEmail || '').toLowerCase() === req.buyer.email);
  res.json({ returns });
}));

app.post('/api/returns', requireBuyer, wrap(async (req, res) => {
  const orderNumber = String(req.body?.orderNumber || '');
  const reason = String(req.body?.reason || '').trim();
  const note = String(req.body?.note || '').trim();
  if (!RETURN_REASONS.includes(reason)) {
    return res.status(400).json({ error: 'Please select a return reason.', reasons: RETURN_REASONS });
  }
  req.params.orderNumber = orderNumber;
  const order = await findBuyerOrder(req, res);
  if (!order) return;
  if (order.status !== 'Delivered') {
    return res.status(409).json({ error: 'A return request can only be made for a delivered order.', code: 'ORDER_NOT_DELIVERED' });
  }
  const shopsInOrder = [...new Set(order.items.map((i) => i.shopSlug).filter(Boolean))];
  const shopSlug = String(req.body?.shopSlug || shopsInOrder[0] || '');
  const items = order.items.filter((i) => i.shopSlug === shopSlug && (i.itemStatus || order.status) === 'Delivered');
  if (!items.length) return res.status(400).json({ error: 'Select a shop from this delivered order.' });
  const existing = (await fetchReturns(req)).find((r) => r.orderNumber === orderNumber
    && r.shopSlug === shopSlug && ['Pending', 'Approved'].includes(r.status));
  if (existing) {
    return res.status(409).json({ error: 'A return request is already open for this order.', code: 'RETURN_ALREADY_OPEN', returnRequest: existing });
  }
  const refundAmount = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const commissionReversal = items.reduce(
    (sum, i) => sum + Math.round(i.price * i.qty * (Number(i.promoPercent ?? 3) / 100)), 0);
  const record = {
    reference: `JV-RET-${Date.now().toString(36).toUpperCase()}`,
    orderNumber,
    buyerEmail: req.buyer.email,
    buyerName: req.buyer.name || order.customer.name || '',
    shopSlug,
    shopName: items[0].shopName || shopSlug,
    shopId: items[0].shopId || null,
    items: items.map((i) => ({ slug: i.slug, name: i.name, image: i.image, price: i.price, qty: i.qty, promoPercent: i.promoPercent ?? 3 })),
    reason, note,
    status: 'Pending',
    refundAmount,
    commissionReversal,
    payoutAdjustment: refundAmount - commissionReversal,
    payoutAdjustmentNote: 'Once approved, the net amount will be adjusted from the seller payout.',
    createdAt: new Date().toISOString(),
    decidedAt: null, decidedBy: null, decisionNote: '', refundPaidAt: null,
  };
  if (!isConfigured) {
    const saved = { id: `ret-${Date.now().toString(36)}`, ...record };
    demoReturns.unshift(saved);
    return res.status(201).json({ returnRequest: saved });
  }
  const shops = await fetchShops(req);
  const shop = shops.find((x) => x.slug === shopSlug);
  const { data, error } = await clientFor(req).from('returns').insert({
    reference: record.reference,
    order_number: orderNumber,
    user_id: req.user.id,
    buyer_email: record.buyerEmail,
    buyer_name: record.buyerName,
    shop_id: shop?.id || record.shopId,
    shop_slug: shopSlug,
    shop_name: record.shopName,
    items: record.items,
    reason, note,
    status: 'Pending',
    refund_amount: refundAmount,
    commission_reversal: commissionReversal,
    payout_adjustment: record.payoutAdjustment,
    payout_adjustment_note: record.payoutAdjustmentNote,
  }).select('*').single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({ returnRequest: normalizeReturn(data) });
}));

app.get('/api/wishlist', requireUser, wrap(async (req, res) => {
  const { data, error } = await clientFor(req).from('wishlist').select('product_slug').eq('user_id', req.user.id);
  if (error) throw new Error(error.message);
  res.json({ wishlist: data.map((r) => r.product_slug) });
}));

app.post('/api/wishlist', requireUser, wrap(async (req, res) => {
  const slug = String(req.body?.slug || '');
  if (!slug) return res.status(400).json({ error: 'Product slug is required.' });
  const { error } = await clientFor(req).from('wishlist').upsert({ user_id: req.user.id, product_slug: slug });
  if (error) throw new Error(error.message);
  res.status(201).json({ ok: true });
}));

app.delete('/api/wishlist/:slug', requireUser, wrap(async (req, res) => {
  const { error } = await clientFor(req).from('wishlist').delete().eq('user_id', req.user.id).eq('product_slug', req.params.slug);
  if (error) throw new Error(error.message);
  res.json({ ok: true });
}));

app.post('/api/newsletter', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (isConfigured) {
    // Plain insert (public-insert RLS policy); a duplicate email is fine.
    const { error } = await clientFor(req).from('newsletter_subscribers').insert({ email });
    if (error && error.code !== '23505') throw new Error(error.message);
  } else {
    demoNewsletter.add(email);
  }
  res.status(201).json({ ok: true, message: 'Welcome to JAYVA — please check your inbox.' });
}));

async function fetchSettings(req) {
  if (!isConfigured) return { ...demoSettings };
  const { data, error } = await clientFor(req).from('settings').select('*');
  if (error) throw new Error(error.message);
  return { ...demoSettings, ...Object.fromEntries(data.map((r) => [r.key, r.value])) };
}

app.get('/api/settings', wrap(async (req, res) => {
  res.json({ settings: await fetchSettings(req) });
}));

// ---------- Admin API ----------
app.post('/api/admin/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!isConfigured) {
    if (![DEMO_ADMIN.email, MAIN_ADMIN_EMAIL].includes(email) || password !== DEMO_ADMIN.password) {
      return res.status(401).json({ error: 'Invalid admin email or password.' });
    }
    return res.json({ token: DEMO_ADMIN.token, admin: { id: 'demo-admin', email: MAIN_ADMIN_EMAIL, name: 'JAYVA Main Admin', role: 'admin', isMainAdmin: true }, mode: 'demo' });
  }
  const sb = clientFor(req);
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.session) return res.status(401).json({ error: 'Invalid admin email or password.' });
  const authed = clientFor({ headers: { authorization: `Bearer ${data.session.access_token}` } });
  const { data: profile } = await authed.from('profiles').select('role,name,email').eq('id', data.user.id).maybeSingle();
  if (profile?.role !== 'admin') return res.status(403).json({ error: 'This account does not have admin access.' });
  res.json({
    token: data.session.access_token,
    admin: { id: data.user.id, email: profile.email || email, name: profile.name || 'Admin', role: 'admin', isMainAdmin: isMainAdminEmail(profile.email || email) },
    mode: 'supabase',
  });
}));

app.get('/api/admin/stats', requireAdmin, wrap(async (req, res) => {
  const [{ products, categories }, orders, customers, shops, visits, payoutSummary] = await Promise.all([
    fetchCatalog(req, { includeInactive: true }), fetchOrders(req), fetchCustomers(req),
    fetchShops(req), fetchVisits(req), payoutSummaries(req),
  ]);
  const live = orders.filter((o) => o.status !== 'Cancelled');
  const byStatus = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * day);
    const key = d.toISOString().slice(0, 10);
    return {
      date: key,
      label: d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
      revenue: live.filter((o) => String(o.date).slice(0, 10) === key).reduce((n, o) => n + o.total, 0),
      orders: live.filter((o) => String(o.date).slice(0, 10) === key).length,
    };
  });
  const categoryPerformance = categories.map((c) => {
    const slugs = new Set(products.filter((p) => p.category === c.slug).map((p) => p.slug));
    const revenue = live.reduce((n, o) => n + o.items.filter((i) => slugs.has(i.slug)).reduce((m, i) => m + i.price * i.qty, 0), 0);
    return { slug: c.slug, name: c.name, products: slugs.size, revenue };
  }).sort((a, b) => b.revenue - a.revenue);
  // ALL shops by sales (not only top) + undelivered orders per shop.
  const shopSales = shops.map((shop) => {
    let sales = 0; let ordersCount = 0; let undeliveredOrders = 0; let undeliveredAmount = 0;
    for (const o of orders) {
      const items = (o.items || []).filter((i) => i.shopSlug === shop.slug);
      if (!items.length) continue;
      const amount = items.reduce((m, i) => m + i.price * i.qty, 0);
      const itemStatus = items[0].itemStatus || o.status;
      if (itemStatus !== 'Cancelled' && o.status !== 'Cancelled') { sales += amount; ordersCount += 1; }
      if (!['Delivered', 'Cancelled'].includes(itemStatus) && o.status !== 'Cancelled') {
        undeliveredOrders += 1; undeliveredAmount += amount;
      }
    }
    return {
      slug: shop.slug, name: shop.name, ownerName: shop.ownerName, email: shop.email,
      city: shop.city, status: shop.status, sales, orders: ordersCount,
      products: products.filter((p) => p.shopSlug === shop.slug).length,
      undeliveredOrders, undeliveredAmount,
    };
  }).sort((a, b) => b.sales - a.sales || String(a.name).localeCompare(String(b.name)));
  const visitors = visitorStats(visits);
  for (const d of last14) d.visitors = visitors.last14Days.find((v) => v.date === d.date)?.visitors || 0;
  const delivered = orders.filter((o) => o.status === 'Delivered');
  const platformIncome = delivered.reduce((n, o) => n + commissionForOrder(o), 0);
  const platformIncomePending = live.filter((o) => o.status !== 'Delivered')
    .reduce((n, o) => n + commissionForOrder(o), 0);
  const buyerEmails = new Set(customers.filter((c) => c.role === 'customer').map((c) => (c.email || '').toLowerCase()));
  if (!isConfigured) for (const a of demoBuyerAccounts) buyerEmails.add(a.email);
  const sellerEmails = new Set(shops.map((shop) => (shop.email || '').toLowerCase()).filter(Boolean));
  if (!isConfigured) for (const a of demoSellerAccounts) sellerEmails.add(a.email);
  else for (const c of customers) if (c.role === 'seller') sellerEmails.add((c.email || '').toLowerCase());
  const pendingPayouts = payoutSummary.sellers.reduce((n, x) => n + x.availableAmount + x.pendingAmount, 0);
  const availablePayouts = payoutSummary.sellers.reduce((n, x) => n + x.availableAmount, 0);
  res.json({
    stats: {
      totalRevenue: live.reduce((n, o) => n + o.total, 0),
      totalSales: live.reduce((n, o) => n + o.total, 0),
      totalOrders: orders.length,
      totalProducts: products.length,
      totalCustomers: customers.filter((c) => c.role !== 'admin').length,
      buyerAccounts: buyerEmails.size,
      sellerAccounts: sellerEmails.size,
      totalShops: shops.length,
      shopsByStatus: {
        approved: shops.filter((shop) => shop.status === 'approved').length,
        pending: shops.filter((shop) => shop.status === 'pending').length,
        suspended: shops.filter((shop) => shop.status === 'suspended').length,
      },
      visitors,
      shopVisitors: Object.fromEntries(
        shops.map((shop) => [shop.slug, shopVisitorStats(visits, shop.slug, products)]),
      ),
      platformIncome,
      platformIncomePending,
      pendingPayouts,
      availablePayouts,
      pendingOrders: byStatus.Pending || 0,
      shopsWithUndelivered: shopSales.filter((x) => x.undeliveredOrders > 0).length,
      lowStock: products.filter((p) => !p.unlimited && p.stock > 0 && p.stock <= 5).length,
      soldOut: products.filter((p) => !p.unlimited && p.stock <= 0).length,
      byStatus,
    },
    recentOrders: orders.slice(0, 6),
    salesLast14Days: last14,
    categoryPerformance,
    shopSales,
  });
}));

app.get('/api/admin/products', requireAdmin, wrap(async (req, res) => {
  const { products, categories } = await fetchCatalog(req, { includeInactive: true });
  res.json({ products, categories });
}));

function cleanProduct(body, existing = {}, minPromoPercent = 3) {
  const name = String(body.name ?? existing.name ?? '').trim();
  const price = Number(body.price ?? existing.price);
  const oldPrice = Object.hasOwn(body, 'oldPrice')
    ? (body.oldPrice === '' || body.oldPrice === null ? null : Number(body.oldPrice))
    : (existing.oldPrice ?? null);
  const stock = body.unlimited ? Number(existing.stock || 0) : Number(body.stock ?? existing.stock ?? 0);
  if (!name) return { error: 'Product name is required.' };
  if (!Number.isFinite(price) || price < 0) return { error: 'Enter a valid price.' };
  if (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice < price)) return { error: 'Original price must be at least the selling price.' };
  if (!Number.isInteger(stock) || stock < 0) return { error: 'Stock must be 0 or more.' };
  const image = String(body.image ?? existing.image ?? '').trim();
  const promoPercent = Number(body.promoPercent ?? existing.promoPercent ?? minPromoPercent);
  if (!Number.isFinite(promoPercent) || promoPercent < minPromoPercent || promoPercent > 100) {
    return { error: `The promoted percent must be at least ${minPromoPercent}% (a higher percent places the product on top).`, code: 'PROMO_BELOW_MINIMUM', minPromoPercent };
  }
  return {
    value: {
      slug: existing.slug || slugify(body.slug || name),
      name,
      brand: String(body.brand ?? existing.brand ?? '').trim() || 'JAYVA',
      category: String(body.category ?? existing.category ?? '').trim(),
      customCategory: String(body.category ?? existing.category ?? '').trim() === 'other' ? String(body.customCategory ?? existing.customCategory ?? '').trim() : '',
      price: Math.round(price),
      oldPrice: oldPrice === null ? null : Math.round(oldPrice),
      rating: Number(body.rating ?? existing.rating ?? 0),
      reviews: Number(body.reviews ?? existing.reviews ?? 0),
      stock,
      unlimited: Boolean(body.unlimited ?? existing.unlimited),
      image,
      gallery: Array.isArray(body.gallery) && body.gallery.length ? body.gallery : (existing.gallery?.length ? existing.gallery : [image].filter(Boolean)),
      featured: Boolean(body.featured ?? existing.featured),
      trending: Boolean(body.trending ?? existing.trending),
      deal: Boolean(body.deal ?? existing.deal),
      promoPercent: Math.round(promoPercent * 100) / 100,
      description: String(body.description ?? existing.description ?? ''),
      specs: body.specs ?? existing.specs ?? {},
      active: body.active !== undefined ? Boolean(body.active) : existing.active !== false,
      shopId: existing.shopId || null,
      shopSlug: existing.shopSlug || null,
      shopName: existing.shopName || null,
    },
  };
}

const productRow = (p) => ({
  slug: p.slug, name: p.name, brand: p.brand, category_slug: p.category, custom_category: p.customCategory || null,
  price: p.price, old_price: p.oldPrice, rating: p.rating, reviews: p.reviews,
  stock: p.stock, unlimited_orders: p.unlimited, image: p.image, gallery: p.gallery,
  featured: p.featured, trending: p.trending, deal: p.deal, promo_percent: p.promoPercent ?? 3,
  description: p.description, specs: p.specs, active: p.active, shop_id: p.shopId || null,
});

app.post('/api/admin/products', requireAdmin, wrap(async (req, res) => {
  const settings = await fetchSettings(req);
  const { value, error, code } = cleanProduct(req.body || {}, {}, Number(settings.minPromoPercent ?? 3));
  if (code) return res.status(400).json({ error, code });
  if (error) return res.status(400).json({ error });
  if (!value.category) return res.status(400).json({ error: 'Choose a category.' });
  if (!isConfigured) {
    if (!demoCategories.some((c) => c.slug === value.category)) return res.status(400).json({ error: 'Category not found.' });
    if (demoProducts.some((p) => p.slug === value.slug)) value.slug = `${value.slug}-${Date.now().toString(36)}`;
    const product = { id: Math.max(0, ...demoProducts.map((p) => p.id || 0)) + 1, ...value };
    demoProducts.unshift(product);
    return res.status(201).json({ product });
  }
  const { data, error: dbError } = await clientFor(req).from('products').insert(productRow(value)).select('*').single();
  if (dbError) return res.status(400).json({ error: dbError.message });
  res.status(201).json({ product: normalizeProduct(data) });
}));

app.put('/api/admin/products/:slug', requireAdmin, wrap(async (req, res) => {
  if (!isConfigured) {
    const idx = demoProducts.findIndex((p) => p.slug === req.params.slug);
    if (idx < 0) return res.status(404).json({ error: 'Product not found.' });
    const settings = await fetchSettings(req);
    const { value, error, code } = cleanProduct(req.body || {}, demoProducts[idx], Number(settings.minPromoPercent ?? 3));
    if (error) return res.status(400).json({ error, code });
    demoProducts[idx] = { ...demoProducts[idx], ...value, slug: demoProducts[idx].slug };
    return res.json({ product: demoProducts[idx] });
  }
  const sb = clientFor(req);
  const { data: existing } = await sb.from('products').select('*').eq('slug', req.params.slug).maybeSingle();
  if (!existing) return res.status(404).json({ error: 'Product not found.' });
  const settings = await fetchSettings(req);
  const { value, error, code } = cleanProduct(req.body || {}, normalizeProduct(existing), Number(settings.minPromoPercent ?? 3));
  if (error) return res.status(400).json({ error, code });
  const { data, error: dbError } = await sb.from('products').update(productRow(value)).eq('slug', req.params.slug).select('*').single();
  if (dbError) return res.status(400).json({ error: dbError.message });
  res.json({ product: normalizeProduct(data) });
}));

app.delete('/api/admin/products/:slug', requireAdmin, wrap(async (req, res) => {
  if (!isConfigured) {
    const idx = demoProducts.findIndex((p) => p.slug === req.params.slug);
    if (idx < 0) return res.status(404).json({ error: 'Product not found.' });
    demoProducts.splice(idx, 1);
    return res.json({ ok: true });
  }
  const { error } = await clientFor(req).from('products').delete().eq('slug', req.params.slug);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
}));

app.get('/api/admin/categories', requireAdmin, wrap(async (req, res) => {
  const { categories, products } = await fetchCatalog(req, { includeInactive: true });
  res.json({
    categories: categories.map((c) => ({ ...c, productCount: products.filter((p) => p.category === c.slug).length })),
  });
}));

app.post('/api/admin/categories', requireAdmin, wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) return res.status(400).json({ error: 'Category name is required.' });
  const category = {
    slug: slugify(req.body?.slug || name), name,
    tagline: String(req.body?.tagline || ''), image: String(req.body?.image || ''),
  };
  if (!isConfigured) {
    if (demoCategories.some((c) => c.slug === category.slug)) return res.status(400).json({ error: 'A category with this slug already exists.' });
    demoCategories.push(category);
    return res.status(201).json({ category });
  }
  const { data, error } = await clientFor(req).from('categories')
    .insert({ ...category, sort_order: Number(req.body?.sortOrder || 99) }).select('*').single();
  if (error) return res.status(400).json({ error: error.message });
  res.status(201).json({ category: data });
}));

app.put('/api/admin/categories/:slug', requireAdmin, wrap(async (req, res) => {
  const patch = {
    name: String(req.body?.name || '').trim(),
    tagline: String(req.body?.tagline || ''),
    image: String(req.body?.image || ''),
  };
  if (!patch.name) return res.status(400).json({ error: 'Category name is required.' });
  if (!isConfigured) {
    const cat = demoCategories.find((c) => c.slug === req.params.slug);
    if (!cat) return res.status(404).json({ error: 'Category not found.' });
    Object.assign(cat, patch);
    return res.json({ category: cat });
  }
  const { data, error } = await clientFor(req).from('categories').update(patch).eq('slug', req.params.slug).select('*').single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ category: data });
}));

app.delete('/api/admin/categories/:slug', requireAdmin, wrap(async (req, res) => {
  const { products } = await fetchCatalog(req, { includeInactive: true });
  if (products.some((p) => p.category === req.params.slug)) {
    return res.status(400).json({ error: 'Move or delete this category\'s products first.' });
  }
  if (!isConfigured) {
    const idx = demoCategories.findIndex((c) => c.slug === req.params.slug);
    if (idx < 0) return res.status(404).json({ error: 'Category not found.' });
    demoCategories.splice(idx, 1);
    return res.json({ ok: true });
  }
  const { error } = await clientFor(req).from('categories').delete().eq('slug', req.params.slug);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
}));

const ORDER_STATUSES = ['Pending', 'Confirmed', 'On the way', 'Delivered', 'Cancelled'];

app.get('/api/admin/orders', requireAdmin, wrap(async (req, res) => {
  let orders = await fetchOrders(req);
  if (req.query.status) orders = orders.filter((o) => o.status === req.query.status);
  res.json({ orders });
}));

app.put('/api/admin/orders/:orderNumber', requireAdmin, wrap(async (req, res) => {
  const status = String(req.body?.status || '');
  if (status && !ORDER_STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid order status.' });
  const estimatedDeliveryDays = req.body?.estimatedDeliveryDays === '' || req.body?.estimatedDeliveryDays == null
    ? null : Number(req.body.estimatedDeliveryDays);
  if (estimatedDeliveryDays !== null && (!Number.isInteger(estimatedDeliveryDays) || estimatedDeliveryDays < 0)) {
    return res.status(400).json({ error: 'Estimated delivery days must be 0 or more.' });
  }
  const customerMessage = String(req.body?.customerMessage || '');

  if (!isConfigured) {
    const order = demoOrders.find((o) => o.orderNumber === req.params.orderNumber);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (status === 'Cancelled' && order.status === 'Delivered') {
      return res.status(409).json({ error: 'A delivered order cannot be cancelled — please use a return/refund request.', code: 'ORDER_NOT_CANCELLABLE' });
    }
    if (status === 'Cancelled' && !order.stockRestored) {
      for (const item of order.items) {
        const product = demoProducts.find((p) => p.slug === item.slug);
        if (product && !product.unlimited) product.stock += item.qty;
      }
      order.stockRestored = true;
    }
    if (status) order.status = status;
    if (status === 'Cancelled') {
      order.cancelReason = String(req.body?.cancelReason || 'Cancelled by Admin');
      order.cancelledBy = 'admin';
      order.cancelledAt = order.cancelledAt || new Date().toISOString();
      for (const item of order.items) item.itemStatus = 'Cancelled';
    }
    if (status === 'Delivered' && !order.deliveredAt) {
      order.deliveredAt = new Date().toISOString();
      for (const item of order.items) { item.itemStatus = 'Delivered'; item.deliveredAt = order.deliveredAt; }
    }
    order.estimatedDeliveryDays = estimatedDeliveryDays;
    order.customerMessage = customerMessage;
    return res.json({ order });
  }

  const sb = clientFor(req);
  if (status === 'Cancelled') {
    const { error } = await sb.rpc('cancel_order', { p_order_number: req.params.orderNumber });
    if (error) return res.status(400).json({ error: error.message });
  }
  const collected = req.body?.paymentStatus === 'Paid';
  if (collected && status !== 'Delivered') {
    return res.status(400).json({ error: 'Collection requires delivery confirmation.' });
  }
  const patch = { estimated_delivery_days: estimatedDeliveryDays, customer_message: customerMessage };
  if (status && status !== 'Cancelled') patch.status = status;
  if (status === 'Delivered') {
    const { data: current, error: lookupError } = await sb.from('orders')
      .select('delivered_at').eq('order_number', req.params.orderNumber).single();
    if (lookupError) return res.status(400).json({ error: lookupError.message });
    patch.delivered_at = current.delivered_at || new Date().toISOString();
  }
  if (collected) patch.payment_status = 'Paid';
  let query = sb.from('orders').update(patch).eq('order_number', req.params.orderNumber);
  if (status && status !== 'Cancelled') query = query.neq('status', 'Cancelled');
  if (collected) query = query.eq('payment', 'Cash on delivery').eq('payment_status', 'Pending');
  const { data, error } = await query.select('*, order_items(*)').single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ order: normalizeOrder(data) });
}));

app.get('/api/admin/customers', requireAdmin, wrap(async (req, res) => {
  res.json({ customers: await fetchCustomers(req) });
}));

// Admin management (Juanid's rule): the Main Admin
// (myjaanjunaidtayyab756@gmail.com) can do everything and can NEVER be
// deleted or demoted by anyone. Only the Main Admin can make another
// account Admin, remove Admin access, or delete an account. Other Admins
// manage the platform but cannot touch admin roles/accounts.
function requireMainAdmin(req, res) {
  if (req.admin?.isMainAdmin) return true;
  res.status(403).json({
    error: 'Only the Main Admin can manage Admin accounts.',
    code: 'MAIN_ADMIN_ONLY',
  });
  return false;
}
const MAIN_ADMIN_PROTECTED = {
  error: 'The Main Admin account is protected and cannot be deleted or demoted.',
  code: 'MAIN_ADMIN_PROTECTED',
};

app.post('/api/admin/access', requireAdmin, wrap(async (req, res) => {
  if (!requireMainAdmin(req, res)) return;
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Enter the email address of an existing JAYVA account.' });
  }
  if (!isConfigured) {
    const target = demoCustomers.find(customer => customer.email?.toLowerCase() === email);
    if (!target) return res.status(404).json({ error: 'No JAYVA account uses that email. Ask them to create an account first.' });
    const alreadyAdmin = target.role === 'admin';
    target.role = 'admin';
    return res.json({ customer: { ...target }, alreadyAdmin });
  }
  const db = clientFor(req);
  const { data: targets, error: lookupError } = await db.from('profiles')
    .select('id,email,name,role').eq('email', email).limit(2);
  if (lookupError) return res.status(500).json({ error: 'Could not look up that account. Try again.' });
  if (!targets.length) return res.status(404).json({ error: 'No JAYVA account uses that email. Ask them to create an account first.' });
  if (targets.length !== 1) return res.status(409).json({ error: 'More than one profile matches that email. No role was changed.' });
  const target = targets[0];
  if (target.role === 'admin') return res.json({ customer: target, alreadyAdmin: true });
  const { data: customer, error } = await db.from('profiles').update({ role: 'admin' })
    .eq('id', target.id).eq('email', email).select('id,email,name,role').maybeSingle();
  if (error || customer?.role !== 'admin') return res.status(409).json({ error: 'Admin access could not be confirmed. Refresh and try again.' });
  res.json({ customer, alreadyAdmin: false });
}));

app.put('/api/admin/customers/:id', requireAdmin, wrap(async (req, res) => {
  if (!requireMainAdmin(req, res)) return undefined;
  const wanted = String(req.body?.role || '').trim().toLowerCase();
  if (!['admin', 'customer'].includes(wanted)) {
    return res.status(400).json({ error: 'Role must be "admin" or "customer".' });
  }
  if (!isConfigured) {
    const target = demoCustomers.find((c) => c.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Account not found.' });
    if (isMainAdminEmail(target.email)) return res.status(403).json(MAIN_ADMIN_PROTECTED);
    // Demoting a seller-Admin returns them to seller; others to customer.
    target.role = wanted === 'admin' ? 'admin'
      : (sellerAccountFor((target.email || '').toLowerCase()) ? 'seller' : 'customer');
    return res.json({ customer: { ...target, isMainAdmin: false } });
  }
  const sb = clientFor(req);
  const { data: target, error: findError } = await sb.from('profiles')
    .select('id,email,name,role,is_seller').eq('id', req.params.id).maybeSingle();
  if (findError) return res.status(400).json({ error: findError.message });
  if (!target) return res.status(404).json({ error: 'Account not found.' });
  if (isMainAdminEmail(target.email)) return res.status(403).json(MAIN_ADMIN_PROTECTED);
  const role = wanted === 'admin' ? 'admin' : (target.is_seller ? 'seller' : 'customer');
  const { data, error } = await sb.from('profiles').update({ role })
    .eq('id', target.id).select('id,email,name,role').single();
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ customer: { ...data, isMainAdmin: false } });
}));

app.delete('/api/admin/customers/:id', requireAdmin, wrap(async (req, res) => {
  if (!requireMainAdmin(req, res)) return undefined;
  if (!isConfigured) {
    const idx = demoCustomers.findIndex((c) => c.id === req.params.id);
    if (idx < 0) return res.status(404).json({ error: 'Account not found.' });
    const target = demoCustomers[idx];
    if (isMainAdminEmail(target.email)) return res.status(403).json(MAIN_ADMIN_PROTECTED);
    const email = (target.email || '').toLowerCase();
    demoCustomers.splice(idx, 1);
    // Kill every session/account side for this email.
    for (let i = demoBuyerAccounts.length - 1; i >= 0; i -= 1) {
      if (demoBuyerAccounts[i].email === email) demoBuyerAccounts.splice(i, 1);
    }
    for (const [t, e] of demoBuyerTokens) if (e === email) demoBuyerTokens.delete(t);
    for (const [t, e] of demoLinkedTokens) if (e === email) demoLinkedTokens.delete(t);
    const seller = sellerAccountFor(email);
    if (seller) {
      seller.deleted = true;
      seller.deletedAt = new Date().toISOString();
      const shopIdx = demoShops.findIndex((shop) => shop.slug === seller.shopSlug);
      if (shopIdx >= 0) {
        const [removed] = demoShops.splice(shopIdx, 1);
        for (let i = demoProducts.length - 1; i >= 0; i -= 1) {
          if (demoProducts[i].shopSlug === removed.slug) demoProducts.splice(i, 1);
        }
      }
      for (const [t, slug] of demoSellerTokens) if (slug === seller.shopSlug) demoSellerTokens.delete(t);
    }
    return res.json({ ok: true, deletedAccount: email });
  }
  const sb = clientFor(req);
  const { data: target, error: findError } = await sb.from('profiles')
    .select('id,email,role').eq('id', req.params.id).maybeSingle();
  if (findError) return res.status(400).json({ error: findError.message });
  if (!target) return res.status(404).json({ error: 'Account not found.' });
  if (isMainAdminEmail(target.email)) return res.status(403).json(MAIN_ADMIN_PROTECTED);
  // No service_role key is ever used, so the auth identity itself cannot be
  // removed from here; deleting the profile removes all platform access
  // (buyer/seller/admin gates all require a profile), and the DB trigger
  // refuses this delete for the Main Admin no matter who asks.
  const { error } = await sb.from('profiles').delete().eq('id', target.id);
  if (error) return res.status(400).json({ error: error.message });
  return res.json({ ok: true, deletedAccount: target.email });
}));

function cleanPaymentMethod(body = {}) {
  const value = {
    accountTitle: String(body.accountTitle || '').trim(),
    bankName: String(body.bankName || '').trim(),
    ibanOrAccountNumber: String(body.ibanOrAccountNumber || '').replace(/\s+/g, '').toUpperCase(),
    merchantId: String(body.merchantId || '').trim(),
    gatewayConnected: false,
    cardMode: 'test',
  };
  if (!value.accountTitle) return { error: 'Account title is required.' };
  if (!value.bankName) return { error: 'Bank name is required.' };
  if (!value.ibanOrAccountNumber) return { error: 'IBAN / account number is required.' };
  if (value.ibanOrAccountNumber.startsWith('PK')
      && !/^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/.test(value.ibanOrAccountNumber)) {
    return { error: 'Please enter a valid Pakistani IBAN (24 characters, starting with PK).' };
  }
  if (!/^[A-Z0-9-]{6,34}$/.test(value.ibanOrAccountNumber)) {
    return { error: 'IBAN / account number must be 6 to 34 letters, numbers or hyphens.' };
  }
  if (value.merchantId && !/^[A-Za-z0-9._-]{2,64}$/.test(value.merchantId)) {
    return { error: 'Merchant ID can contain letters, numbers, dots, hyphens and underscores.' };
  }
  return { value };
}

async function fetchPaymentMethod(req) {
  if (!isConfigured) return { ...demoPaymentMethod };
  const { data, error } = await clientFor(req)
    .from('admin_payment_method')
    .select('account_title,bank_name,iban_or_account_number,merchant_id,updated_at')
    .eq('id', true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return {
    accountTitle: data?.account_title || '',
    bankName: data?.bank_name || '',
    ibanOrAccountNumber: data?.iban_or_account_number || '',
    merchantId: data?.merchant_id || '',
    gatewayConnected: false,
    cardMode: 'test',
    updatedAt: data?.updated_at || null,
  };
}

app.get('/api/admin/payment-method', requireAdmin, wrap(async (req, res) => {
  res.json({ paymentMethod: await fetchPaymentMethod(req) });
}));

app.put('/api/admin/payment-method', requireAdmin, wrap(async (req, res) => {
  const { value, error } = cleanPaymentMethod(req.body || {});
  if (error) return res.status(400).json({ error });
  const updatedAt = new Date().toISOString();
  if (!isConfigured) {
    demoPaymentMethod = { ...value, updatedAt };
    return res.json({ paymentMethod: { ...demoPaymentMethod } });
  }
  const { error: dbError } = await clientFor(req).from('admin_payment_method').upsert({
    id: true,
    account_title: value.accountTitle,
    bank_name: value.bankName,
    iban_or_account_number: value.ibanOrAccountNumber,
    merchant_id: value.merchantId,
    updated_at: updatedAt,
  }, { onConflict: 'id' });
  if (dbError) return res.status(400).json({ error: dbError.message });
  res.json({ paymentMethod: await fetchPaymentMethod(req) });
}));

app.get('/api/admin/settings', requireAdmin, wrap(async (req, res) => {
  res.json({ settings: await fetchSettings(req) });
}));

app.put('/api/admin/settings', requireAdmin, wrap(async (req, res) => {
  const { patch, error: validationError } = validateSettings(req.body);
  if (validationError) return res.status(400).json({ error: validationError });
  if (!isConfigured) {
    Object.assign(demoSettings, patch);
    return res.json({ settings: { ...demoSettings } });
  }
  const rows = Object.entries(patch).map(([key, value]) => ({ key, value }));
  if (rows.length) {
    const { error } = await clientFor(req).from('settings').upsert(rows, { onConflict: 'key' });
    if (error) return res.status(400).json({ error: error.message });
  }
  res.json({ settings: await fetchSettings(req) });
}));


// ---------- Linked sign-out ----------
// One sign-out ends BOTH sides of a linked (same-email buyer + seller)
// session: the linked token and any role tokens for that email die here.
app.post('/api/auth/logout', wrap(async (req, res) => {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (isConfigured) return res.json({ ok: true, mode: 'supabase' }); // client supabase.auth.signOut()
  const email = demoLinkedTokens.get(token) || demoBuyerTokens.get(token)
    || demoSellerAccounts.find((a) => a.shopSlug === demoSellerTokens.get(token))?.email || null;
  if (token) { demoLinkedTokens.delete(token); demoBuyerTokens.delete(token); demoSellerTokens.delete(token); }
  if (email) {
    for (const [t, e] of demoLinkedTokens) if (e === email) demoLinkedTokens.delete(t);
    for (const [t, e] of demoBuyerTokens) if (e === email) demoBuyerTokens.delete(t);
    const slug = sellerAccountFor(email)?.shopSlug;
    for (const [t, s2] of demoSellerTokens) if (s2 === slug) demoSellerTokens.delete(t);
  }
  res.json({ ok: true, mode: 'demo' });
}));

// ---------- Buyer auth (separate account, linked session) ----------
app.post('/api/buyer/register', wrap(async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!name) return res.status(400).json({ error: 'Please enter your name.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  if (isConfigured) {
    return res.status(400).json({ error: 'Buyer registration uses Supabase Auth directly (role: customer).' });
  }
  if (demoBuyerAccounts.some((a) => a.email === email)) {
    return res.status(409).json({ error: 'A buyer account with this email already exists. Please sign in.' });
  }
  // Same email may also hold a seller account: accounts stay separate, but
  // the password must match so ONE sign-in opens both sides.
  const seller = sellerAccountFor(email);
  if (seller && !seller.deleted && seller.password !== password) {
    return res.status(409).json({ error: SAME_PASSWORD_MESSAGE });
  }
  demoBuyerAccounts.push({ email, password, name });
  const token = issueLinkedToken(email);
  res.status(201).json({ token, ...linkedPayload(email), mode: 'demo' });
}));

app.post('/api/buyer/login', wrap(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (isConfigured) {
    const sb = clientFor(req);
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.session) return res.status(401).json({ error: 'Invalid buyer email or password.' });
    const authed = clientFor({ headers: { authorization: `Bearer ${data.session.access_token}` } });
    const { data: profile } = await authed.from('profiles').select('*').eq('id', data.user.id).maybeSingle();
    if (!(profile?.role === 'customer' || profile?.is_buyer)) {
      return res.status(403).json({ error: 'No buyer account for this email yet. Create a buyer account with the same email — one sign-in will open both.' });
    }
    const shopRow = await fetchOwnShop(authed, data.user.id).catch(() => null);
    const hasSeller = Boolean(profile?.is_seller || (shopRow && shopRow.status !== 'deleted'));
    return res.json({
      token: data.session.access_token,
      roles: hasSeller ? ['customer', 'seller'] : ['customer'],
      linked: hasSeller,
      buyer: { id: data.user.id, email, name: profile.name || email, role: 'customer' },
      seller: hasSeller && shopRow ? { id: data.user.id, email, name: shopRow.owner_name, role: 'seller' } : null,
      shop: hasSeller && shopRow ? normalizeShop(shopRow) : null,
      mode: 'supabase',
    });
  }
  const account = demoBuyerAccounts.find((a) => a.email === email && a.password === password);
  if (!account) {
    if (buyerAccountFor(email)) return res.status(401).json({ error: 'Invalid buyer email or password.' });
    if (sellerAccountFor(email)) {
      return res.status(403).json({ error: 'No buyer account for this email yet. Create a buyer account with the same email — one sign-in will open both.' });
    }
    return res.status(401).json({ error: 'Invalid buyer email or password.' });
  }
  // One login: linked token also opens the seller side when this email has
  // a seller account — no second password at the Seller Dashboard.
  const token = issueLinkedToken(email);
  res.json({ token, ...linkedPayload(email), mode: 'demo' });
}));

// ---------- Seller API ----------
// Strict roles: a seller only ever sees/manages their OWN shop, products,
// orders and earnings. Touching another seller's product is 403, always.

function sellerOrdersFor(orders, shop) {
  const result = [];
  for (const order of orders) {
    const items = (order.items || []).filter(
      (i) => i.shopSlug === shop.slug || (shop.id && i.shopId === shop.id),
    );
    if (!items.length) continue;
    const itemsTotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    result.push({
      ...order,
      items,
      itemsTotal,
      itemStatus: items.every((item) => item.itemStatus === 'Cancelled')
        ? 'Cancelled'
        : order.status === 'Delivered'
          ? 'Delivered'
          : items[0].itemStatus || order.status,
    });
  }
  return result;
}

// Commission is per listing: each item's seller-chosen promoPercent is
// deducted when that item sells (snapshot taken at order time). Sale money
// comes to the platform first; the platform keeps its percent and pays the
// rest to the seller on the Admin-set schedule (daily / 2 days / weekly).
const PAYOUT_SCHEDULE_DAYS = { daily: 1, '2days': 2, weekly: 7 };
const payoutScheduleDays = (schedule) => PAYOUT_SCHEDULE_DAYS[schedule] ?? 7;
const payoutScheduleLabel = (schedule) => ({
  daily: 'Daily (1 day after delivery)',
  '2days': '2 days after delivery',
  weekly: 'Weekly (7 days after delivery)',
}[schedule] || 'Weekly (7 days after delivery)');

function commissionForOrder(order) {
  return Math.round((order.items || []).reduce(
    (sum, i) => sum + i.price * i.qty * (Number(i.promoPercent ?? 3) / 100), 0));
}

function payoutInfoForOrder(order, payouts, schedule, now = Date.now(), returns = []) {
  const commission = commissionForOrder(order);
  // Approved return/refund seller payout se adjust hota hai (net amount,
  // percent katauti wapas platform ko nahi jati). Note earnings mein dikhta hai.
  const returnAdjustment = (returns || [])
    .filter((r) => r.orderNumber === order.orderNumber && ['Approved', 'Refund paid'].includes(r.status))
    .reduce((sum, r) => sum + Number(r.payoutAdjustment || 0), 0);
  const net = order.itemsTotal - commission - returnAdjustment;
  const paid = payouts.find((pay) => pay.status === 'Paid' && (pay.orderNumbers || []).includes(order.orderNumber));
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
  return { commission, returnAdjustment, net, deliveredAt, dueDate, payoutStatus, payoutReference: paid?.reference || null, paidAt: paid?.paidAt || paid?.date || null };
}

function earningsFor(orders, payouts, minPromoPercent, payoutSchedule = 'weekly', returns = []) {
  const delivered = orders.filter((o) => o.itemStatus === 'Delivered');
  const inProgress = orders.filter((o) => ['Pending', 'Confirmed', 'On the way'].includes(o.itemStatus));
  const grossDelivered = delivered.reduce((sum, o) => sum + o.itemsTotal, 0);
  const grossPending = inProgress.reduce((sum, o) => sum + o.itemsTotal, 0);
  const commissionCharged = delivered.reduce((sum, o) => sum + commissionForOrder(o), 0);
  const commissionPending = inProgress.reduce((sum, o) => sum + commissionForOrder(o), 0);
  const paidOut = payouts.filter((pay) => pay.status === 'Paid').reduce((sum, pay) => sum + pay.amount, 0);
  const returnAdjustments = (returns || [])
    .filter((r) => ['Approved', 'Refund paid'].includes(r.status))
    .reduce((sum, r) => sum + Number(r.payoutAdjustment || 0), 0);
  const totalEarned = grossDelivered - commissionCharged - returnAdjustments;
  const orderBreakdown = orders.map((o) => {
    const info = payoutInfoForOrder(o, payouts, payoutSchedule, Date.now(), returns);
    return {
      orderNumber: o.orderNumber, date: o.date, itemStatus: o.itemStatus,
      itemsTotal: o.itemsTotal,
      commission: info.commission,
      returnAdjustment: info.returnAdjustment || 0,
      returnAdjustmentNote: info.returnAdjustment ? 'Approved return/refund adjusted from the payout hai.' : '',
      net: info.net,
      deliveredAt: info.deliveredAt,
      payoutDueDate: info.dueDate,
      payoutStatus: info.payoutStatus,
      payoutReference: info.payoutReference,
      paidAt: info.paidAt,
      items: (o.items || []).map((i) => ({
        slug: i.slug, name: i.name, price: i.price, qty: i.qty,
        promoPercent: Number(i.promoPercent ?? 3),
        commission: Math.round(i.price * i.qty * (Number(i.promoPercent ?? 3) / 100)),
      })),
    };
  });
  return {
    minPromoPercent: Number(minPromoPercent ?? 3),
    payoutSchedule,
    payoutScheduleDays: payoutScheduleDays(payoutSchedule),
    payoutScheduleLabel: payoutScheduleLabel(payoutSchedule),
    grossSales: grossDelivered + grossPending,
    pendingGross: grossPending,
    commissionCharged,
    commissionPending,
    returnAdjustments,
    totalEarned,
    // Pending = sale ho gayi / ho rahi hai, payout due date abhi nahi aayi.
    pending: orderBreakdown.filter((o) => o.payoutStatus === 'Pending').reduce((sum, o) => sum + o.net, 0),
    // Available = due date aa gayi, Admin payout de sakta hai.
    available: orderBreakdown.filter((o) => o.payoutStatus === 'Available').reduce((sum, o) => sum + o.net, 0),
    paidOut,
    payouts,
    orderBreakdown,
  };
}

async function fetchSellerPayouts(req, shop) {
  if (!isConfigured) return demoPayouts.filter((p) => p.shopSlug === shop.slug).map((p) => ({ ...p }));
  const { data, error } = await clientFor(req)
    .from('payouts').select('*').eq('shop_id', shop.id).order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data.map((r) => ({
    id: r.id, reference: r.reference, date: r.paid_at || r.created_at,
    paidAt: r.paid_at || null, dueDate: r.due_date || null,
    amount: r.amount, gross: r.gross ?? null, commission: r.commission ?? null,
    method: r.method, status: r.status, orderNumbers: r.order_numbers || [],
    shopId: r.shop_id,
  }));
}

app.post('/api/seller/register', wrap(async (req, res) => {
  const body = req.body || {};
  const shopName = String(body.shopName || '').trim();
  const ownerName = String(body.ownerName || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').trim();
  const city = String(body.city || '').trim();
  const category = String(body.category || '').trim();
  const customCategory = category === 'other' ? String(body.customCategory || '').trim() : '';
  const description = String(body.description || '').trim();
  if (shopName.length < 3) return res.status(400).json({ error: 'Shop name must be at least 3 characters.' });
  if (ownerName.length < 3) return res.status(400).json({ error: 'Please enter the shop owner name.' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });
  if (phone.replace(/\D/g, '').length < 10) return res.status(400).json({ error: 'Please enter a valid mobile number.' });
  if (!city) return res.status(400).json({ error: 'Please enter your city.' });
  if (category === 'other' && customCategory.length < 2) return res.status(400).json({ error: 'Please write your category name.' });
  if (description.length < 20) return res.status(400).json({ error: 'Tell buyers about your shop in at least 20 characters.' });

  if (isConfigured) {
    // The authenticated buyer or seller owns the pending shop. Admin review
    // is required before it can publish products or become visible to buyers.
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Please sign in first, then open your shop.' });
    const sb = clientFor(req);
    const { data: auth, error: authError } = await sb.auth.getUser(token);
    if (authError || !auth.user) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    if (String(auth.user.email || '').toLowerCase() !== email) {
      return res.status(403).json({ error: 'Use the email address of the JAYVA account you signed in with.' });
    }
    const { data: profile } = await sb.from('profiles').select('*').eq('id', auth.user.id).maybeSingle();
    if (profile?.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts use the Admin Panel, not the Seller Centre.' });
    }
    // Linked accounts: a signed-in buyer may open a shop with the SAME
    // email; the seller account is a separate record on the same identity.
    const { data: existingShops } = await sb.from('shops').select('slug,status').eq('owner_id', auth.user.id);
    if ((existingShops || []).some((row) => row.status === 'deleted')) {
      return res.status(403).json({ error: ACCOUNT_DELETED_MESSAGE, code: 'ACCOUNT_DELETED' });
    }
    // Suspended shop ke baad seller dobara nayi shop bana sakta hai;
    // Admin-deleted account dobara register nahi kar sakta (upar check).
    // approved/pending shop ho to dusri shop nahi.
    if ((existingShops || []).some((row) => row.status !== 'suspended')) {
      return res.status(409).json({ error: 'This account already has a shop.' });
    }
    let slug = slugify(body.slug || shopName);
    const { data: taken } = await sb.from('shops').select('slug').eq('slug', slug).maybeSingle();
    if (taken) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    const { data: shopRow, error } = await sb.from('shops').insert({
      owner_id: auth.user.id, slug, name: shopName, owner_name: ownerName, email, phone, city,
      category, custom_category: customCategory || null, description, status: 'pending',
      delivery_policy: 'Dispatch in 1-2 days; delivery in 2-5 working days across Pakistan.',
      returns_policy: '7-day easy returns on unused items.',
    }).select('*').single();
    if (error?.code === '23505') return res.status(409).json({ error: 'A shop with this name or owner already exists. Check Seller Centre or choose a different name.' });
    if (error?.code === '42501') return res.status(403).json({ error: 'Your account cannot open this shop right now. Sign in with your buyer or seller account, or contact JAYVA support.' });
    if (error) return res.status(400).json({ error: error.message });
    // Mark the linked seller side after the shop is created.
    await sb.from('profiles').update({ is_seller: true }).eq('id', auth.user.id);
    const isBuyer = profile?.role === 'customer' || profile?.is_buyer;
    return res.status(201).json({
      shop: normalizeShop(shopRow),
      roles: isBuyer ? ['customer', 'seller'] : ['seller'],
      linked: Boolean(isBuyer),
      buyer: isBuyer ? { id: auth.user.id, email: auth.user.email, name: profile?.name || auth.user.email, role: 'customer' } : null,
      seller: { id: auth.user.id, email: auth.user.email, name: ownerName, role: 'seller' },
      mode: 'supabase',
    });
  }

  const password = String(body.password || '');
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  // Same email may also hold a buyer account: separate records, one login.
  const buyer = buyerAccountFor(email);
  if (buyer && buyer.password !== password) {
    return res.status(409).json({ error: SAME_PASSWORD_MESSAGE });
  }
  const existingAccount = demoSellerAccounts.find((a) => a.email === email);
  if (existingAccount?.deleted) {
    return res.status(403).json({ error: ACCOUNT_DELETED_MESSAGE, code: 'ACCOUNT_DELETED' });
  }
  if (existingAccount) {
    const existingShop = demoShops.find((shop) => shop.slug === existingAccount.shopSlug);
    // Suspended shop ke baad wahi seller dobara nayi shop
    // bana sakta hai (purani se alag). Approved/pending ho to sign in kare.
    if (existingShop && existingShop.status !== 'suspended') {
      return res.status(409).json({ error: 'A seller account with this email already exists. Please sign in.' });
    }
  }
  let slug = slugify(body.slug || shopName);
  if (demoShops.some((s) => s.slug === slug)) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  const shop = {
    slug, name: shopName, ownerName, email, phone, city, category, customCategory, description,
    logo: '', banner: '', rating: 0, reviews: 0, followers: 0,
    status: 'pending', // every new shop waits for Admin approval, demo mode included
    verified: false, vacationMode: false,
    deliveryPolicy: 'Dispatch in 1-2 days; delivery in 2-5 working days across Pakistan.',
    returnsPolicy: '7-day easy returns on unused items.',
    payoutMethod: { method: 'bank', accountTitle: ownerName, bankName: '', accountNumber: '' },
    joined: new Date().toISOString().slice(0, 10),
  };
  demoShops.push(shop);
  if (existingAccount) { existingAccount.password = password; existingAccount.shopSlug = slug; }
  else demoSellerAccounts.push({ email, password, shopSlug: slug });
  const token = issueLinkedToken(email);
  res.status(201).json({ token, ...linkedPayload(email), shop, mode: 'demo' });
}));

app.post('/api/seller/login', wrap(async (req, res) => {
  if (isConfigured) {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const sb = clientFor(req);
    let user = null;
    let sessionToken = token;
    if (token) {
      const { data, error } = await sb.auth.getUser(token);
      if (!error && data.user) user = data.user;
    }
    if (!user && email && password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data.session) return res.status(401).json({ error: 'Invalid seller email or password.' });
      user = data.user;
      sessionToken = data.session.access_token;
    }
    if (!user) return res.status(401).json({ error: 'Invalid seller email or password.' });
    const authed = clientFor({ headers: { authorization: `Bearer ${sessionToken}` } });
    const { data: profile } = await authed.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (profile?.role === 'admin') {
      return res.status(403).json({ error: 'Admin accounts use the Admin Panel, not the Seller Centre.' });
    }
    const shopRow = await fetchOwnShop(authed, user.id);
    if (!shopRow) return res.status(403).json({ error: 'No seller account for this email yet. Open a shop with the same email — one sign-in will open both.' });
    if (shopRow.status === 'deleted') return res.status(403).json({ error: ACCOUNT_DELETED_MESSAGE, code: 'ACCOUNT_DELETED' });
    const isBuyer = profile?.role === 'customer' || profile?.is_buyer;
    return res.json({
      token: sessionToken,
      roles: isBuyer ? ['customer', 'seller'] : ['seller'],
      linked: Boolean(isBuyer),
      buyer: isBuyer ? { id: user.id, email: user.email, name: profile?.name || user.email, role: 'customer' } : null,
      shop: normalizeShop(shopRow),
      seller: { id: user.id, email: user.email, name: shopRow.owner_name, role: 'seller' },
      mode: 'supabase',
    });
  }
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const account = demoSellerAccounts.find((a) => a.email === email && a.password === password);
  if (!account) {
    if (sellerAccountFor(email)) return res.status(401).json({ error: 'Invalid seller email or password.' });
    if (buyerAccountFor(email)) {
      return res.status(403).json({ error: 'No seller account for this email yet. Open a shop with the same email — one sign-in will open both.' });
    }
    return res.status(401).json({ error: 'Invalid seller email or password.' });
  }
  if (account.deleted) return res.status(403).json({ error: ACCOUNT_DELETED_MESSAGE, code: 'ACCOUNT_DELETED' });
  const shop = demoShops.find((s) => s.slug === account.shopSlug);
  if (!shop) return res.status(403).json({ error: ACCOUNT_DELETED_MESSAGE, code: 'ACCOUNT_DELETED' });
  // One login: linked token also opens the buyer side when this email has
  // a buyer account — no second password at My Account.
  const token = issueLinkedToken(email);
  res.json({ token, ...linkedPayload(email), shop, mode: 'demo' });
}));

app.get('/api/seller/stats', requireSeller, wrap(async (req, res) => {
  const [{ products }, orders, settings, visits] = await Promise.all([
    fetchCatalog(req, { includeInactive: true }), fetchOrders(req), fetchSettings(req),
    fetchVisits(req).catch(() => []),
  ]);
  const mine = products.filter((p) => p.shopSlug === req.shop.slug);
  const myOrders = sellerOrdersFor(orders, req.shop);
  const live = myOrders.filter((o) => o.itemStatus !== 'Cancelled');
  const salesLast14Days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * day);
    const key = d.toISOString().slice(0, 10);
    const dayOrders = live.filter((o) => String(o.date).slice(0, 10) === key);
    return {
      date: key,
      label: d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
      revenue: dayOrders.reduce((sum, o) => sum + o.itemsTotal, 0),
      orders: dayOrders.length,
    };
  });
  const byProduct = new Map();
  for (const o of live) for (const i of o.items) {
    const row = byProduct.get(i.slug) || { slug: i.slug, name: i.name, image: i.image, qty: 0, revenue: 0 };
    row.qty += i.qty; row.revenue += i.price * i.qty;
    byProduct.set(i.slug, row);
  }
  res.json({
    shop: req.shop,
    stats: {
      totalSales: live.reduce((sum, o) => sum + o.itemsTotal, 0),
      totalOrders: myOrders.length,
      totalProducts: mine.length,
      pendingOrders: myOrders.filter((o) => o.itemStatus === 'Pending').length,
      lowStock: mine.filter((p) => !p.unlimited && p.stock > 0 && p.stock <= 5),
      soldOut: mine.filter((p) => !p.unlimited && p.stock <= 0),
      minPromoPercent: settings.minPromoPercent ?? 3,
      payoutSchedule: settings.payoutSchedule || 'weekly',
      shopVisitors: shopVisitorStats(visits, req.shop.slug, mine),
    },
    salesLast14Days,
    topProducts: [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    recentOrders: myOrders.slice(0, 6),
  });
}));

app.get('/api/seller/products', requireSeller, wrap(async (req, res) => {
  const { products } = await fetchCatalog(req, { includeInactive: true });
  res.json({ products: products.filter((p) => p.shopSlug === req.shop.slug) });
}));

app.post('/api/seller/products', requireSeller, wrap(async (req, res) => {
  // No listing before Admin approval.
  if (req.shop.status !== 'approved') {
    return res.status(403).json({
      error: req.shop.status === 'pending'
        ? 'Your shop is waiting for Admin approval. You can add listings after approval.'
        : 'Your shop is suspended by JAYVA Admin, so new listings are blocked.',
      code: 'SHOP_NOT_APPROVED',
    });
  }
  const settings = await fetchSettings(req);
  const minPromoPercent = Number(settings.minPromoPercent ?? 3);
  const { value, error, code } = cleanProduct(req.body || {}, {}, minPromoPercent);
  if (error) return res.status(400).json({ error, code, minPromoPercent });
  if (!value.category) return res.status(400).json({ error: 'Choose a category.' });
  if (value.category === 'other' && String(value.customCategory || '').trim().length < 2) return res.status(400).json({ error: 'Please write your category name.' });
  // Platform listing rules must be agreed before publishing.
  if (req.body?.rulesAgreed !== true) {
    return res.status(400).json({ error: 'Please agree to the JAYVA listing rules before publishing.', code: 'LISTING_RULES_NOT_AGREED' });
  }
  // A seller's product always belongs to their own shop — never anyone else's.
  value.shopSlug = req.shop.slug;
  value.shopName = req.shop.name;
  value.shopId = req.shop.id || null;
  if (!isConfigured) {
    if (!demoCategories.some((c) => c.slug === value.category)) return res.status(400).json({ error: 'Category not found.' });
    if (demoProducts.some((p) => p.slug === value.slug)) value.slug = `${value.slug}-${Date.now().toString(36)}`;
    const product = { id: Math.max(0, ...demoProducts.map((p) => p.id || 0)) + 1, ...value };
    demoProducts.unshift(product);
    return res.status(201).json({ product });
  }
  const { data, error: dbError } = await clientFor(req).from('products').insert(productRow(value)).select('*').single();
  if (dbError) {
    const belowMin = /PROMO_BELOW_MINIMUM/.test(dbError.message);
    return res.status(400).json({ error: dbError.message, ...(belowMin ? { code: 'PROMO_BELOW_MINIMUM', minPromoPercent } : {}) });
  }
  res.status(201).json({ product: { ...normalizeProduct(data), shopSlug: req.shop.slug, shopName: req.shop.name } });
}));

async function ownProduct(req, res) {
  const { products } = await fetchCatalog(req, { includeInactive: true });
  const product = products.find((p) => p.slug === req.params.slug);
  if (!product) { res.status(404).json({ error: 'Product not found.' }); return null; }
  if (product.shopSlug !== req.shop.slug) {
    res.status(403).json({ error: 'This product belongs to another seller. You can only manage your own shop.' });
    return null;
  }
  return product;
}

app.put('/api/seller/products/:slug', requireSeller, wrap(async (req, res) => {
  const existing = await ownProduct(req, res);
  if (!existing) return;
  const settings = await fetchSettings(req);
  const minPromoPercent = Number(settings.minPromoPercent ?? 3);
  const { value, error, code } = cleanProduct(req.body || {}, existing, minPromoPercent);
  if (error) return res.status(400).json({ error, code, minPromoPercent });
  value.shopSlug = req.shop.slug;
  value.shopName = req.shop.name;
  value.shopId = req.shop.id || existing.shopId || null;
  if (!isConfigured) {
    const idx = demoProducts.findIndex((p) => p.slug === req.params.slug);
    demoProducts[idx] = { ...demoProducts[idx], ...value, slug: demoProducts[idx].slug };
    return res.json({ product: demoProducts[idx] });
  }
  const { data, error: dbError } = await clientFor(req).from('products')
    .update(productRow(value)).eq('slug', req.params.slug).select('*').single();
  if (dbError) return res.status(400).json({ error: dbError.message });
  res.json({ product: { ...normalizeProduct(data), shopSlug: req.shop.slug, shopName: req.shop.name } });
}));

app.delete('/api/seller/products/:slug', requireSeller, wrap(async (req, res) => {
  const existing = await ownProduct(req, res);
  if (!existing) return;
  if (!isConfigured) {
    const idx = demoProducts.findIndex((p) => p.slug === req.params.slug);
    demoProducts.splice(idx, 1);
    return res.json({ ok: true });
  }
  const { error } = await clientFor(req).from('products').delete().eq('slug', req.params.slug);
  if (error) return res.status(400).json({ error: error.message });
  res.json({ ok: true });
}));

app.get('/api/seller/orders', requireSeller, wrap(async (req, res) => {
  const orders = await fetchOrders(req);
  const all = sellerOrdersFor(orders, req.shop);
  let mine = all;
  if (req.query.status) mine = mine.filter((o) => o.itemStatus === req.query.status);
  res.json({
    orders: mine,
    counts: {
      All: all.length,
      Pending: all.filter((o) => o.itemStatus === 'Pending').length, // New
      Confirmed: all.filter((o) => o.itemStatus === 'Confirmed').length, // Processing
      'On the way': all.filter((o) => o.itemStatus === 'On the way').length, // Shipped
      Delivered: all.filter((o) => o.itemStatus === 'Delivered').length,
      Cancelled: all.filter((o) => o.itemStatus === 'Cancelled').length,
    },
  });
}));

const SELLER_FLOW = ['Pending', 'Confirmed', 'On the way', 'Delivered'];

app.put('/api/seller/orders/:orderNumber', requireSeller, wrap(async (req, res) => {
  const status = String(req.body?.status || '');
  if (![...SELLER_FLOW, 'Cancelled'].includes(status)) {
    return res.status(400).json({ error: 'Seller status must be Pending, Confirmed, On the way, Delivered or Cancelled.' });
  }
  const orders = await fetchOrders(req);
  const sellerOrder = sellerOrdersFor(orders, req.shop).find((o) => o.orderNumber === req.params.orderNumber);
  if (!sellerOrder) {
    const exists = orders.some((o) => o.orderNumber === req.params.orderNumber);
    return res.status(exists ? 403 : 404).json({ error: exists ? 'This order has none of your items.' : 'Order not found.' });
  }
  const current = sellerOrder.itemStatus;
  if (status === 'Cancelled') {
    const reason = String(req.body?.reason || req.body?.cancelReason || '').trim();
    if (!CANCEL_REASONS.includes(reason)) {
      return res.status(400).json({ error: 'Please select a cancellation reason.', reasons: CANCEL_REASONS });
    }
    if (!['Pending', 'Confirmed'].includes(current)) {
      return res.status(409).json({
        error: `A shipped or delivered order cannot be cancelled (current status: ${current}).`,
        code: 'ORDER_NOT_CANCELLABLE',
      });
    }
    if (!isConfigured) {
      const order = demoOrders.find((o) => o.orderNumber === req.params.orderNumber);
      const mine = order.items.filter((i) => i.shopSlug === req.shop.slug);
      for (const item of mine) {
        const product = demoProducts.find((x) => x.slug === item.slug);
        if (product && !product.unlimited && !item.stockRestored) product.stock += item.qty;
        item.stockRestored = true;
        item.itemStatus = 'Cancelled';
        item.cancelReason = reason;
      }
      if (order.items.every((i) => (i.itemStatus || order.status) === 'Cancelled')) {
        order.status = 'Cancelled';
        order.stockRestored = true;
      }
      order.cancelReason = reason;
      order.cancelledBy = 'seller';
      order.cancelledAt = new Date().toISOString();
      return res.json({ order: sellerOrdersFor([order], req.shop)[0] });
    }
    const { error } = await clientFor(req).rpc('cancel_order_items_by_seller', {
      p_order_number: req.params.orderNumber, p_reason: reason,
    });
    if (error) {
      const notCancellable = /ORDER_NOT_CANCELLABLE/.test(error.message);
      return res.status(notCancellable ? 409 : 400).json({ error: error.message, ...(notCancellable ? { code: 'ORDER_NOT_CANCELLABLE' } : {}) });
    }
    const fresh = await fetchOrders(req);
    return res.json({ order: sellerOrdersFor(fresh, req.shop).find((o) => o.orderNumber === req.params.orderNumber) });
  }
  // Status sirf aage barhta hai: New -> Processing -> Shipped -> Delivered.
  if (SELLER_FLOW.indexOf(status) !== SELLER_FLOW.indexOf(current) + 1) {
    return res.status(409).json({
      error: `An order cannot move directly from ${current} to ${status}. Next step: ${SELLER_FLOW[SELLER_FLOW.indexOf(current) + 1] || 'none'}.`,
      code: 'INVALID_STATUS_TRANSITION',
    });
  }
  if (!isConfigured) {
    const order = demoOrders.find((o) => o.orderNumber === req.params.orderNumber);
    const mine = order.items.filter((i) => i.shopSlug === req.shop.slug);
    for (const item of mine) {
      item.itemStatus = status;
      if (status === 'Delivered' && !item.deliveredAt) item.deliveredAt = new Date().toISOString();
    }
    if (status === 'Delivered' && order.items.every((i) => (i.itemStatus || order.status) === 'Delivered')) {
      order.deliveredAt = order.deliveredAt || new Date().toISOString();
    }
    if (order.items.every((i) => (i.itemStatus || order.status) === status)) order.status = status;
    return res.json({ order: sellerOrdersFor([order], req.shop)[0] });
  }
  const sb = clientFor(req);
  const { data: order } = await sb.from('orders').select('id').eq('order_number', req.params.orderNumber).maybeSingle();
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  const itemPatch = { item_status: status };
  if (status === 'Delivered') itemPatch.delivered_at = new Date().toISOString();
  const { data: updated, error } = await sb.from('order_items')
    .update(itemPatch).eq('order_id', order.id).eq('shop_id', req.shop.id).select('*');
  if (error) return res.status(400).json({ error: error.message });
  if (!updated?.length) return res.status(403).json({ error: 'This order has none of your items.' });
  const fresh = await fetchOrders(req);
  res.json({ order: sellerOrdersFor(fresh, req.shop).find((o) => o.orderNumber === req.params.orderNumber) });
}));

// ---------- Return / refund requests (seller decision only; Admin read-only) ----------
async function decideReturn(req, res, actor) {
  if (actor === 'admin') {
    return res.status(403).json({
      error: 'Return and refund decisions are made by the seller only. Admin can view the record but cannot approve, reject or mark a refund as paid.',
      code: 'RETURN_SELLER_ONLY',
    });
  }
  const status = String(req.body?.status || '');
  const allowed = ['Approved', 'Rejected', 'Refund paid'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `Return status must be ${allowed.join(', ')}.` });
  }
  const note = String(req.body?.note || req.body?.decisionNote || '').trim();
  if (!isConfigured) {
    const record = demoReturns.find((r) => r.id === req.params.id || r.reference === req.params.id);
    if (!record) return res.status(404).json({ error: 'Return request not found.' });
    if (actor === 'seller' && record.shopSlug !== req.shop.slug) {
      return res.status(403).json({ error: 'This return request belongs to another seller.' });
    }
    if (status === 'Refund paid' && record.status !== 'Approved') {
      return res.status(409).json({ error: 'A refund can only be marked as paid for an Approved request.', code: 'RETURN_NOT_APPROVED' });
    }
    if (status !== 'Refund paid' && record.status !== 'Pending') {
      return res.status(409).json({ error: `This return request is already ${record.status}.`, code: 'RETURN_ALREADY_DECIDED' });
    }
    record.status = status;
    record.decidedAt = new Date().toISOString();
    record.decidedBy = actor;
    if (note) record.decisionNote = note;
    if (status === 'Approved') {
      record.payoutAdjustmentNote = `Approved: ${record.payoutAdjustment} will be adjusted from the seller payout (refund ${record.refundAmount}, percent reversal ${record.commissionReversal}).`;
    }
    if (status === 'Refund paid') {
      record.refundPaidAt = new Date().toISOString();
      record.payoutAdjustmentNote = `Refund paid by the seller: ${record.refundAmount} returned to the buyer; ${record.payoutAdjustment} adjusted from the seller payout.`;
    }
    return res.json({ returnRequest: { ...record } });
  }
  const { data, error } = await clientFor(req).rpc('update_return_status', {
    p_return_id: req.params.id, p_status: status, p_note: note,
  });
  if (error) {
    const forbidden = /RETURN_FORBIDDEN/.test(error.message);
    const conflict = /RETURN_ALREADY_DECIDED|RETURN_NOT_APPROVED/.test(error.message);
    return res.status(forbidden ? 403 : conflict ? 409 : 400).json({ error: error.message });
  }
  res.json({ returnRequest: normalizeReturn(data) });
}

app.get('/api/seller/returns', requireSeller, wrap(async (req, res) => {
  const returns = (await fetchReturns(req))
    .filter((r) => r.shopSlug === req.shop.slug || (req.shop.id && r.shopId === req.shop.id));
  res.json({
    returns,
    counts: {
      All: returns.length,
      Pending: returns.filter((r) => r.status === 'Pending').length,
      Approved: returns.filter((r) => r.status === 'Approved').length,
      Rejected: returns.filter((r) => r.status === 'Rejected').length,
      'Refund paid': returns.filter((r) => r.status === 'Refund paid').length,
    },
  });
}));

app.put('/api/seller/returns/:id', requireSeller, wrap(async (req, res) => decideReturn(req, res, 'seller')));

app.get('/api/admin/returns', requireAdmin, wrap(async (req, res) => {
  const returns = await fetchReturns(req);
  res.json({
    returns,
    counts: {
      All: returns.length,
      Pending: returns.filter((r) => r.status === 'Pending').length,
      Approved: returns.filter((r) => r.status === 'Approved').length,
      Rejected: returns.filter((r) => r.status === 'Rejected').length,
      'Refund paid': returns.filter((r) => r.status === 'Refund paid').length,
    },
  });
}));

app.put('/api/admin/returns/:id', requireAdmin, wrap(async (req, res) => decideReturn(req, res, 'admin')));

app.get('/api/seller/earnings', requireSeller, wrap(async (req, res) => {
  const [orders, settings, payouts, returns] = await Promise.all([
    fetchOrders(req), fetchSettings(req), fetchSellerPayouts(req, req.shop), fetchReturns(req),
  ]);
  const ownReturns = returns.filter((r) => r.shopSlug === req.shop.slug || (req.shop.id && r.shopId === req.shop.id));
  res.set('Cache-Control', 'private, no-store');
  res.json(earningsFor(sellerOrdersFor(orders, req.shop), payouts, settings.minPromoPercent ?? 3, settings.payoutSchedule || 'weekly', ownReturns));
}));

app.get('/api/seller/shop', requireSeller, wrap(async (req, res) => {
  res.json({ shop: req.shop });
}));

app.put('/api/seller/shop', requireSeller, wrap(async (req, res) => {
  const body = req.body || {};
  // Sellers edit their own shop identity/policies — never status or platform percent.
  const patch = {};
  if (body.name !== undefined) patch.name = String(body.name).trim();
  if (body.description !== undefined) patch.description = String(body.description);
  if (body.city !== undefined) patch.city = String(body.city).trim();
  if (body.phone !== undefined) patch.phone = String(body.phone).trim();
  if (body.logo !== undefined) patch.logo = String(body.logo);
  if (body.banner !== undefined) patch.banner = String(body.banner);
  if (body.deliveryPolicy !== undefined) patch.deliveryPolicy = String(body.deliveryPolicy);
  if (body.returnsPolicy !== undefined) patch.returnsPolicy = String(body.returnsPolicy);
  if (body.vacationMode !== undefined) patch.vacationMode = Boolean(body.vacationMode);
  if (body.payoutMethod !== undefined) patch.payoutMethod = body.payoutMethod;
  if (patch.name !== undefined && patch.name.length < 3) return res.status(400).json({ error: 'Shop name must be at least 3 characters.' });

  if (!isConfigured) {
    Object.assign(req.shop, patch);
    for (const p of demoProducts) if (p.shopSlug === req.shop.slug) p.shopName = req.shop.name;
    return res.json({ shop: req.shop });
  }
  const row = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.description !== undefined) row.description = patch.description;
  if (patch.city !== undefined) row.city = patch.city;
  if (patch.phone !== undefined) row.phone = patch.phone;
  if (patch.logo !== undefined) row.logo_url = patch.logo;
  if (patch.banner !== undefined) row.banner_url = patch.banner;
  if (patch.deliveryPolicy !== undefined) row.delivery_policy = patch.deliveryPolicy;
  if (patch.returnsPolicy !== undefined) row.returns_policy = patch.returnsPolicy;
  if (patch.vacationMode !== undefined) row.vacation_mode = patch.vacationMode;
  if (patch.payoutMethod !== undefined) row.payout_method = patch.payoutMethod;
  const { data, error } = await clientFor(req).from('shops')
    .update(row).eq('id', req.shop.id).select('*').single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ shop: normalizeShop(data) });
}));

// ---------- Admin payouts ----------
// Sale money platform ke paas aata hai; Admin yahan dekhta hai kis seller ko
// kitna dena hai (due date ke saath) aur payout ko Paid mark karta hai.
async function fetchAllPayouts(req) {
  if (!isConfigured) return demoPayouts.map((pay) => ({ ...pay }));
  const { data, error } = await clientFor(req).from('payouts').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data.map((r) => ({
    id: r.id, reference: r.reference, date: r.paid_at || r.created_at, paidAt: r.paid_at || null,
    dueDate: r.due_date || null, amount: r.amount, gross: r.gross ?? null, commission: r.commission ?? null,
    method: r.method, status: r.status, orderNumbers: r.order_numbers || [], shopId: r.shop_id,
  }));
}

async function payoutSummaries(req) {
  const [shops, orders, payouts, settings, returns] = await Promise.all([
    fetchShops(req), fetchOrders(req), fetchAllPayouts(req), fetchSettings(req), fetchReturns(req),
  ]);
  const schedule = settings.payoutSchedule || 'weekly';
  const sellers = shops.map((shop) => {
    const shopPayouts = payouts.filter((pay) => pay.shopSlug === shop.slug || (shop.id && pay.shopId === shop.id));
    const shopReturns = returns.filter((r) => r.shopSlug === shop.slug || (shop.id && r.shopId === shop.id));
    const mine = sellerOrdersFor(orders, shop)
      .map((o) => ({ order: o, info: payoutInfoForOrder(o, shopPayouts, schedule, Date.now(), shopReturns) }));
    const available = mine.filter((x) => x.info.payoutStatus === 'Available');
    const pending = mine.filter((x) => x.info.payoutStatus === 'Pending');
    return {
      shopSlug: shop.slug, shopName: shop.name, ownerName: shop.ownerName, city: shop.city,
      payoutMethod: shop.payoutMethod || null,
      availableAmount: available.reduce((sum, x) => sum + x.info.net, 0),
      availableOrders: available.map((x) => x.order.orderNumber),
      earliestDueDate: available.map((x) => x.info.dueDate).sort()[0] || null,
      pendingAmount: pending.reduce((sum, x) => sum + x.info.net, 0),
      nextDueDate: pending.map((x) => x.info.dueDate).filter(Boolean).sort()[0] || null,
      paidOut: shopPayouts.filter((pay) => pay.status === 'Paid').reduce((sum, pay) => sum + pay.amount, 0),
      returnAdjustments: shopReturns
        .filter((r) => ['Approved', 'Refund paid'].includes(r.status))
        .reduce((sum, r) => sum + Number(r.payoutAdjustment || 0), 0),
      pendingReturns: shopReturns.filter((r) => r.status === 'Pending').length,
    };
  });
  return { schedule, scheduleDays: payoutScheduleDays(schedule), scheduleLabel: payoutScheduleLabel(schedule), sellers, payouts };
}

app.get('/api/admin/payouts', requireAdmin, wrap(async (req, res) => {
  const { schedule, scheduleDays, scheduleLabel, sellers, payouts } = await payoutSummaries(req);
  res.json({
    payoutSchedule: schedule, payoutScheduleDays: scheduleDays, payoutScheduleLabel: scheduleLabel,
    sellers,
    payouts,
    totals: {
      available: sellers.reduce((sum, x) => sum + x.availableAmount, 0),
      pending: sellers.reduce((sum, x) => sum + x.pendingAmount, 0),
      paidOut: sellers.reduce((sum, x) => sum + x.paidOut, 0),
    },
  });
}));

app.post('/api/admin/payouts', requireAdmin, wrap(async (req, res) => {
  const shopSlug = String(req.body?.shopSlug || '');
  if (!shopSlug) return res.status(400).json({ error: 'shopSlug is required.' });
  if (!isConfigured) {
    const shop = demoShops.find((x) => x.slug === shopSlug);
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    const { sellers } = await payoutSummaries(req);
    const summary = sellers.find((x) => x.shopSlug === shopSlug);
    if (!summary || summary.availableAmount <= 0 || !summary.availableOrders.length) {
      return res.status(409).json({ error: 'This seller has no payout due yet.', code: 'NO_PAYOUT_DUE' });
    }
    const orders = summary.availableOrders
      .map((n) => sellerOrdersFor(demoOrders, shop).find((o) => o.orderNumber === n)).filter(Boolean);
    const gross = orders.reduce((sum, o) => sum + o.itemsTotal, 0);
    const commission = orders.reduce((sum, o) => sum + commissionForOrder(o), 0);
    const returnAdjustment = orders.reduce((sum, o) => sum + demoReturns
      .filter((r) => r.orderNumber === o.orderNumber && r.shopSlug === shopSlug && ['Approved', 'Refund paid'].includes(r.status))
      .reduce((m, r) => m + Number(r.payoutAdjustment || 0), 0), 0);
    const payout = {
      id: `pay-${Date.now().toString(36)}`,
      reference: `JV-PAY-${Date.now().toString(36).toUpperCase()}`,
      shopSlug, date: new Date().toISOString(), paidAt: new Date().toISOString(),
      dueDate: summary.earliestDueDate,
      amount: gross - commission - returnAdjustment, gross, commission, returnAdjustment,
      method: 'Bank transfer',
      status: 'Paid', orderNumbers: summary.availableOrders,
    };
    demoPayouts.unshift(payout);
    return res.status(201).json({ payout });
  }
  const shops = await fetchShops(req);
  const shop = shops.find((x) => x.slug === shopSlug);
  if (!shop) return res.status(404).json({ error: 'Shop not found.' });
  const { data, error } = await clientFor(req).rpc('admin_create_payout', { p_shop_id: shop.id });
  if (error) {
    const noDue = /NO_PAYOUT_DUE/.test(error.message);
    return res.status(noDue ? 409 : 400).json({ error: error.message, ...(noDue ? { code: 'NO_PAYOUT_DUE' } : {}) });
  }
  res.status(201).json({ payout: data });
}));

// ---------- Admin shops ----------
app.get('/api/admin/shops', requireAdmin, wrap(async (req, res) => {
  const [shops, { products }, visits, orders] = await Promise.all([
    fetchShops(req), fetchCatalog(req, { includeInactive: true }), fetchVisits(req), fetchOrders(req),
  ]);
  res.json({
    shops: shops.map((s) => {
      let sales = 0; let undeliveredOrders = 0; let undeliveredAmount = 0;
      for (const o of orders) {
        const items = (o.items || []).filter((i) => i.shopSlug === s.slug);
        if (!items.length) continue;
        const amount = items.reduce((m, i) => m + i.price * i.qty, 0);
        const itemStatus = items[0].itemStatus || o.status;
        if (itemStatus !== 'Cancelled' && o.status !== 'Cancelled') sales += amount;
        if (!['Delivered', 'Cancelled'].includes(itemStatus) && o.status !== 'Cancelled') {
          undeliveredOrders += 1; undeliveredAmount += amount;
        }
      }
      return {
        ...s, sales, undeliveredOrders, undeliveredAmount,
        productCount: products.filter((p) => p.shopSlug === s.slug).length,
        visitors: shopVisitorStats(visits, s.slug, products),
      };
    }),
  });
}));

app.put('/api/admin/shops/:slug', requireAdmin, wrap(async (req, res) => {
  const status = String(req.body?.status || '');
  if (!['approved', 'pending', 'suspended'].includes(status)) {
    return res.status(400).json({ error: 'Shop status must be approved, pending or suspended.' });
  }
  if (!isConfigured) {
    const shop = demoShops.find((s) => s.slug === req.params.slug);
    if (!shop) return res.status(404).json({ error: 'Shop not found.' });
    shop.status = status;
    return res.json({ shop });
  }
  const { data, error } = await clientFor(req).from('shops')
    .update({ status }).eq('slug', req.params.slug).select('*').single();
  if (error) return res.status(400).json({ error: error.message });
  res.json({ shop: normalizeShop(data) });
}));


app.delete('/api/admin/shops/:slug', requireAdmin, wrap(async (req, res) => {
  if (!isConfigured) {
    const idx = demoShops.findIndex((s) => s.slug === req.params.slug);
    if (idx < 0) return res.status(404).json({ error: 'Shop not found.' });
    // Pending payout is calculated BEFORE removal, then forfeited.
    const summary = await payoutSummaries(req).catch(() => null);
    const mine = summary?.sellers?.find((x) => x.shopSlug === req.params.slug);
    const forfeitedAmount = (mine?.availableAmount || 0) + (mine?.pendingAmount || 0);
    const [removed] = demoShops.splice(idx, 1);
    const before = demoProducts.length;
    for (let i = demoProducts.length - 1; i >= 0; i -= 1) {
      if (demoProducts[i].shopSlug === removed.slug) demoProducts.splice(i, 1);
    }
    // Account deleted for breaking platform rules: listings gone (above),
    // seller tokens killed, pending payout forfeited — JAYVA will not pay it.
    // This also covers a seller who took orders and did not deliver them.
    for (const [token, slug] of demoSellerTokens) if (slug === removed.slug) demoSellerTokens.delete(token);
    // Linked session loses its seller side (buyer side of same email stays:
    // requireSeller refuses deleted accounts on a linked token).
    for (const account of demoSellerAccounts) {
      if (account.shopSlug === removed.slug || (account.email || '').toLowerCase() === (removed.email || '').toLowerCase()) {
        account.deleted = true;
        account.deletedShopSlug = removed.slug;
        account.deletedAt = new Date().toISOString();
      }
    }
    if (forfeitedAmount > 0) {
      demoPayouts.unshift({
        id: `pay-forfeit-${Date.now().toString(36)}`,
        reference: `JV-FORFEIT-${Date.now().toString(36).toUpperCase()}`,
        shopSlug: removed.slug, shopName: removed.name,
        date: new Date().toISOString(), paidAt: null, dueDate: null,
        amount: forfeitedAmount, gross: forfeitedAmount, commission: 0,
        method: 'Bank transfer', status: 'Forfeited', orderNumbers: [],
      });
    }
    return res.json({
      ok: true, deletedShop: removed.slug, deletedProducts: before - demoProducts.length,
      accountDeleted: true, payoutForfeited: forfeitedAmount, message: ACCOUNT_DELETED_MESSAGE,
    });
  }
  const sb = clientFor(req);
  const { data: shop } = await sb.from('shops').select('id,slug').eq('slug', req.params.slug).maybeSingle();
  if (!shop) return res.status(404).json({ error: 'Shop not found.' });
  const { data: deletedProducts, error: productError } = await sb.from('products')
    .delete().eq('shop_id', shop.id).select('slug');
  if (productError) return res.status(400).json({ error: productError.message });
  // Pending payout is forfeited — JAYVA will not pay a deleted account.
  const { data: forfeited } = await sb.from('payouts')
    .update({ status: 'Forfeited' }).eq('shop_id', shop.id).eq('status', 'Pending').select('amount');
  // Keep a 'deleted' tombstone row so the seller's next login shows the
  // rules message instead of a fresh start. Listings are already gone.
  const { error } = await sb.from('shops').update({ status: 'deleted', verified: false }).eq('id', shop.id);
  if (error) return res.status(400).json({ error: error.message });
  res.json({
    ok: true, deletedShop: shop.slug, deletedProducts: deletedProducts?.length || 0,
    accountDeleted: true,
    payoutForfeited: (forfeited || []).reduce((n, p) => n + Number(p.amount || 0), 0),
    message: ACCOUNT_DELETED_MESSAGE,
  });
}));

app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }));

module.exports = app;
