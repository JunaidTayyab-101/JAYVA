import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { products as catalogProducts } from '../data/catalog.js';
import { demoShops, shopBySlug, withShop } from '../data/shops.js';
import { apiFetch, isApiMode } from '../lib/api.js';
import { observeAuthSession } from '../lib/auth-observer.js';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { withPromo, commissionForItem, payoutInfoForOrder, payoutScheduleLabel, payoutScheduleDays, DEFAULT_MIN_PROMO } from '../lib/promo.js';
import { loadReturns, saveReturns } from '../lib/orders.js';
import { demoShopVisitors, loadLocalVisits } from '../lib/visitors.js';
import {
  SAME_PASSWORD_MESSAGE, applyLinkedResponse, clearLinkedSessions,
  demoBuyerAccount, openBuyerSideFor,
} from '../lib/linkedSession.js';

// Seller data layer (mirrors the admin pattern).
// Demo mode: the seller's shop, product overrides/new products, order-item
// statuses and payout settings live in localStorage; the storefront merges
// them in (see StoreContext) so a seller product really appears on JAYVA.
// API mode: the same shape is loaded from /api/seller/* and every mutation is
// synced; the server enforces that a seller only ever touches their own shop.
const SellerContext = createContext(null);
export const useSeller = () => useContext(SellerContext);

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const SELLER_DB_KEY = 'jayva:sellerDb:v1';
export const SELLER_SESSION_KEY = 'jayva:sellerSession:v1';
const day = 86400000;

const load = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } };
export const notifyShopsChanged = () => window.dispatchEvent(new Event('jayva:shops-changed'));
export const slugify = (text) => String(text || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/**
 * For header/footer links: ONLY a currently signed-in seller counts.
 * A shop/account merely saved on this device (including the seeded demo
 * shop) must never reveal the Seller Dashboard link to a guest, a buyer
 * or the Admin.
 */
export function signedInSellerShop() {
  const session = load(SELLER_SESSION_KEY, null);
  if (!session?.shopSlug || session.role !== 'seller' || !session.token) return null;
  const email = String(session.email || '').trim().toLowerCase();
  const db = load(SELLER_DB_KEY, null);
  const deletedSellers = load('jayva:adminDb:v1', null)?.deletedSellers || [];
  if ((db?.accountDeleted && String(db.account?.email || '').trim().toLowerCase() === email)
    || deletedSellers.some((d) => String(d.email || '').trim().toLowerCase() === email)) return null;
  return { slug: session.shopSlug, name: session.shopName || 'My Shop', email };
}

function seedPayouts() {
  // Paid demo payouts for the oldest delivered orders, exact nets, linked by
  // order number. The most recent delivered order stays Available.
  const delivered = seedSellerOrders().filter((o) => o.status === 'Delivered');
  return delivered.slice(1).map((order, idx) => {
    const gross = order.items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const commission = order.items.reduce((sum, i) => sum + commissionForItem(i), 0);
    const paidAt = new Date(new Date(order.date).getTime() + 7 * day).toISOString();
    return {
      id: `pay-demo-${idx + 1}`, reference: `JV-PAY-${1001 + idx}`,
      date: paidAt, paidAt, dueDate: paidAt,
      amount: gross - commission, gross, commission,
      method: 'Bank transfer', status: 'Paid',
      orderNumbers: [order.orderNumber],
    };
  });
}

function seedDb() {
  return {
    shop: { ...shopBySlug('techbazaar-pk') },
    account: { email: 'seller@jayva.pk', password: 'seller123', ownerName: 'Ahmed Raza' },
    products: [], // seller edits (full copies) + brand-new products
    deletedSlugs: [],
    orderItemStatus: {}, // orderNumber -> seller item status
    payouts: seedPayouts(),
    payoutMethod: { method: 'bank', accountTitle: 'Ahmed Raza', bankName: 'Meezan Bank', accountNumber: '' },
  };
}

// Seeded demo orders that contain TechBazaar items, so the demo seller
// dashboard/earnings have real-looking history from the first minute.
function seedSellerOrders() {
  const picks = [
    [8, 0, 'Pending', 'Ayesha Khan', 'Lahore', [[0, 1]]],
    [7, 1, 'Pending', 'Bilal Ahmed', 'Karachi', [[20, 2]]],
    [6, 2, 'Confirmed', 'Fatima Noor', 'Islamabad', [[22, 1]]],
    [5, 3, 'On the way', 'Usman Tariq', 'Faisalabad', [[1, 1]]],
    [4, 5, 'Delivered', 'Hira Shahid', 'Lahore', [[20, 1], [21, 2]]],
    [3, 7, 'Delivered', 'Ali Raza', 'Multan', [[2, 1]]],
    [2, 10, 'Delivered', 'Mahnoor Aslam', 'Rawalpindi', [[23, 1]]],
    [1, 12, 'Delivered', 'Hamza Iqbal', 'Peshawar', [[3, 1]]],
  ];
  return picks.map(([n, daysAgo, status, name, city, items]) => {
    const lines = items.map(([idx, qty]) => {
      const p = withPromo(withShop(catalogProducts[idx]));
      return { slug: p.slug, name: p.name, image: p.image, price: p.price, qty, promoPercent: p.promoPercent ?? 3, shopSlug: p.shopSlug, shopName: p.shopName, itemStatus: status };
    });
    const subtotal = lines.reduce((s, i) => s + i.price * i.qty, 0);
    return {
      orderNumber: `JV-DEMO${String(n).padStart(3, '0')}`,
      date: new Date(Date.now() - daysAgo * day).toISOString(),
      status,
      customer: { name, phone: '0300-0000000', address: 'Demo address', city, email: `${name.split(' ')[0].toLowerCase()}@example.com` },
      items: lines, subtotal, delivery: subtotal >= 5000 ? 0 : 250,
      total: subtotal + (subtotal >= 5000 ? 0 : 250), payment: 'Card payment (Test mode)', paymentStatus: 'Paid (test)',
      deliveredAt: status === 'Delivered' ? new Date(Date.now() - daysAgo * day).toISOString() : null,
    };
  });
}

export function SellerProvider({ children }) {
  const [db, setDb] = useState(() => load(SELLER_DB_KEY, null) || seedDb());
  const [session, setSession] = useState(() => load(SELLER_SESSION_KEY, null));
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [source, setSource] = useState(isApiMode ? 'api-pending' : 'demo');
  const [apiData, setApiData] = useState(null);
  const [returns, setReturns] = useState(() => loadReturns());
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3400);
  }, []);

  useEffect(() => { save(SELLER_DB_KEY, db); }, [db]);

  // Admin approval (demo, same browser) lands in the admin DB; mirror the
  // shop status here so listing unlocks as soon as the shop is approved.
  useEffect(() => {
    const syncStatus = () => {
      const adminDb = load('jayva:adminDb:v1', null);
      const row = (adminDb?.shops || []).find((s) => s.slug === db.shop.slug);
      if (row?.status && row.status !== db.shop.status) {
        setDb((prev) => (prev.shop.slug === row.slug ? { ...prev, shop: { ...prev.shop, status: row.status } } : prev));
      }
    };
    syncStatus();
    window.addEventListener('jayva:shops-changed', syncStatus);
    return () => window.removeEventListener('jayva:shops-changed', syncStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.shop.slug, db.shop.status]);
  useEffect(() => { save(SELLER_SESSION_KEY, session); }, [session]);

  // Persistent seller login (Supabase mode): restore the saved session on
  // refresh/reopen, keep the stored token fresh on auto-refresh, and only
  // end the session on an explicit Sign out.
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    return observeAuthSession(supabase.auth, async (authSession, event, isCurrent) => {
      const stored = load(SELLER_SESSION_KEY, null);
      if (!authSession?.user || event === 'PASSWORD_RECOVERY') {
        if (isCurrent()) setSession(null);
        if (isCurrent()) setAuthReady(true);
        return;
      }
      const email = String(authSession.user.email || '').toLowerCase();
      if (event === 'TOKEN_REFRESHED' && stored?.mode === 'supabase' && stored.email === email) {
        if (stored.token !== authSession.access_token) setSession({ ...stored, token: authSession.access_token });
        if (isCurrent()) setAuthReady(true);
        return;
      }
      if (isCurrent() && stored?.email !== email) setSession(null);
      {
        // Session saved by Supabase but local seller record missing: rebuild
        // it from the API so the seller is not asked to log in again.
        try {
          const r = await apiFetch('/api/seller/login', { method: 'POST', body: JSON.stringify({}) });
          if (!isCurrent()) return;
          if (r?.shop?.slug) {
            setDb((prev) => ({ ...prev, shop: { ...prev.shop, ...r.shop } }));
            setSession({ email, name: r.shop.ownerName || r.shop.name, shopSlug: r.shop.slug, shopName: r.shop.name, role: 'seller', mode: 'supabase', token: authSession.access_token });
          } else setSession(null);
        } catch { if (isCurrent()) setSession(null); }
      }
      if (isCurrent()) setAuthReady(true);
    }, () => { setSession(null); setAuthReady(true); });
  }, []);

  const sellerFetch = useCallback(async (path, options = {}) => {
    // Supabase mode: apiFetch forwards the real JWT. Demo-API mode: seller token.
    if (isSupabaseConfigured) return apiFetch(path, options);
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        ...(options.headers || {}),
      },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
    return body;
  }, [session]);

  const loadApi = useCallback(async () => {
    const [stats, products, orders, earnings, shop, returnsRes] = await Promise.all([
      sellerFetch('/api/seller/stats').catch(() => null),
      sellerFetch('/api/seller/products').catch(() => null),
      sellerFetch('/api/seller/orders').catch(() => null),
      sellerFetch('/api/seller/earnings').catch(() => null),
      sellerFetch('/api/seller/shop').catch(() => null),
      sellerFetch('/api/seller/returns').catch(() => null),
    ]);
    if (Array.isArray(returnsRes?.returns)) setReturns(returnsRes.returns);
    if (stats || products || orders) {
      setApiData({ stats, products: products?.products, orders: orders?.orders, earnings });
      if (shop?.shop) setDb((prev) => ({ ...prev, shop: { ...prev.shop, ...shop.shop } }));
      setSource('api');
    } else {
      setSource('demo-fallback');
    }
  }, [sellerFetch]);

  useEffect(() => {
    if (!isApiMode || !session) return;
    loadApi();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.shopSlug, session?.token]);

  const sync = useCallback((path, method, body) => {
    if (!isApiMode || !session) return;
    sellerFetch(path, { method, body: body ? JSON.stringify(body) : undefined })
      .then(() => loadApi())
      .catch((e) => showToast(`Saved on this device. API sync failed: ${e.message}`));
  }, [sellerFetch, session, loadApi, showToast]);

  const startSession = useCallback((shop, email, mode, token) => {
    const next = { email, name: shop.ownerName || shop.name, shopSlug: shop.slug, shopName: shop.name, role: 'seller', mode, token: token || `demo-seller-${shop.slug}` };
    setSession(next);
    notifyShopsChanged();
    return next;
  }, []);

  const register = useCallback(async (form) => {
    const email = String(form.email || '').trim().toLowerCase();
    const adminDbDeleted = load('jayva:adminDb:v1', null)?.deletedSellers || [];
    if (db.accountDeleted && db.account?.email === email
      || adminDbDeleted.some((d) => d.email && d.email === email)) {
      throw new Error('You broke the platform rules, so JAYVA has deleted your account.');
    }
    let slug = slugify(form.shopName);
    if (!slug) throw new Error('Please enter your shop name.');
    if (demoShops.some((s) => s.slug === slug) || (db.shop.slug === slug && db.account?.email !== email)) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
    const shop = {
      slug, name: form.shopName.trim(), ownerName: form.ownerName.trim(), email,
      phone: form.phone.trim(), city: form.city.trim(), category: form.category,
      customCategory: form.category === 'other' ? String(form.customCategory || '').trim() : '',
      description: form.description.trim(), logo: '', banner: '',
      rating: 0, reviews: 0, followers: 0, verified: false, vacationMode: false,
      deliveryPolicy: 'Dispatch in 1–2 days; delivery in 2–5 working days across Pakistan.',
      returnsPolicy: '7-day easy returns on unused items.',
      joined: new Date().toISOString().slice(0, 10),
      // Every new shop starts as pending — in demo mode too. The seller can
      // add listings only after Admin approves the shop.
      status: 'pending',
    };

    if (isSupabaseConfigured) {
      // Linked accounts: already signed in with this email (e.g. as a buyer)?
      // Reuse that identity — opening a shop adds the seller side, no new
      // password and no second login afterwards.
      const { data: existing } = await supabase.auth.getSession();
      let authSession = existing?.session?.user?.email?.toLowerCase() === email ? existing.session : null;
      if (!authSession) {
        const { data, error } = await supabase.auth.signUp({
          email, password: form.password,
          options: { data: { name: form.ownerName.trim(), role: 'seller' } },
        });
        if (error) throw new Error(error.message);
        authSession = data.session;
      }
      if (!authSession) throw new Error('This email may already have an account, or needs email confirmation. Sign in first with this email, then open your shop — one sign-in will open both accounts.');
      const r = await apiFetch('/api/seller/register', { method: 'POST', body: JSON.stringify({ ...form, slug }) });
      const created = { ...shop, ...(r.shop || {}) };
      setDb({ shop: created, account: { email, ownerName: form.ownerName.trim() }, products: [], deletedSlugs: [], orderItemStatus: {}, payouts: [], payoutMethod: { method: 'bank', accountTitle: form.ownerName.trim(), bankName: '', accountNumber: '' } });
      applyLinkedResponse(r, email, authSession.access_token);
      return startSession(created, email, 'supabase', authSession.access_token);
    }

    // Same email may already hold a buyer account: separate records, but
    // the password must match so one sign-in opens both sides.
    const buyer = demoBuyerAccount(email);
    if (buyer && buyer.password !== form.password) throw new Error(SAME_PASSWORD_MESSAGE);
    let token = null;
    if (isApiMode) {
      const r = await fetch(`${API_URL}/api/seller/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, slug }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || 'Could not open your shop. Please try again.');
      token = body.token;
      if (body.shop) Object.assign(shop, body.shop);
      applyLinkedResponse(body, email, body.token); // buyer side opens too
    }
    setDb({
      shop,
      account: { email, password: form.password, ownerName: form.ownerName.trim() },
      products: [], deletedSlugs: [], orderItemStatus: {}, payouts: [],
      payoutMethod: { method: 'bank', accountTitle: form.ownerName.trim(), bankName: '', accountNumber: '' },
    });
    const next = startSession(shop, email, isApiMode ? 'demo-api' : 'demo', token);
    if (!isApiMode) openBuyerSideFor(email);
    showToast(`Welcome to JAYVA, ${shop.name}! Your shop is waiting for Admin approval. You can add listings after approval.`);
    return next;
  }, [db.shop.slug, db.account?.email, startSession, showToast]);

  const login = useCallback(async (email, password) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const adminDbDeleted = load('jayva:adminDb:v1', null)?.deletedSellers || [];
    if ((db.accountDeleted && db.account?.email === cleanEmail)
      || adminDbDeleted.some((d) => d.email && d.email === cleanEmail)) {
      throw new Error('You broke the platform rules, so JAYVA has deleted your account.');
    }
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error || !data.session) throw new Error('Invalid seller email or password.');
      const r = await apiFetch('/api/seller/login', { method: 'POST', body: JSON.stringify({}) });
      const shop = { ...db.shop, ...(r.shop || {}) };
      setDb((prev) => ({ ...prev, shop }));
      applyLinkedResponse(r, cleanEmail, data.session.access_token);
      return startSession(shop, cleanEmail, 'supabase', data.session.access_token);
    }
    if (isApiMode) {
      try {
        const r = await fetch(`${API_URL}/api/seller/login`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || 'Invalid seller email or password.');
        const shop = { ...db.shop, ...(body.shop || {}) };
        if (body.shop) setDb((prev) => ({ ...prev, shop, account: { email: cleanEmail, password, ownerName: shop.ownerName } }));
        applyLinkedResponse(body, cleanEmail, body.token); // buyer side opens too
        return startSession(shop, cleanEmail, 'demo-api', body.token);
      } catch (e) {
        if (/Invalid|seller account|shop|broke the platform rules|deleted your account/i.test(e.message)) throw e;
        // API unreachable: fall through to the local demo check.
      }
    }
    if (db.account?.email === cleanEmail && db.account?.password === password) {
      const next = startSession(db.shop, cleanEmail, 'demo');
      openBuyerSideFor(cleanEmail); // linked: buyer side without re-login
      return next;
    }
    if (demoBuyerAccount(cleanEmail)) {
      throw new Error('No seller account for this email yet. Open a shop with the same email — one sign-in will open both.');
    }
    throw new Error('Invalid seller email or password. New to JAYVA? Open your shop first.');
  }, [db, startSession]);

  const demoLogin = useCallback(() => login('seller@jayva.pk', 'seller123'), [login]);

  const logout = useCallback(async () => {
    if (isSupabaseConfigured) { try { await supabase.auth.signOut(); } catch { /* ignore */ } }
    clearLinkedSessions(session?.email); // linked buyer side ends too
    setSession(null);
    setApiData(null);
    notifyShopsChanged();
  }, [session?.email]);

  const saveProduct = useCallback(async (form, existingSlug) => {
    // No listing before Admin approval — enforced here as well as in the UI
    // and on the server, so a pending shop can never create a product.
    if (!existingSlug && db.shop.status !== 'approved') {
      throw new Error('Your shop is waiting for Admin approval. You can add listings after approval.');
    }
    const adminDb = load('jayva:adminDb:v1', null);
    const minPromo = Number(apiData?.stats?.stats?.minPromoPercent ?? adminDb?.settings?.minPromoPercent ?? DEFAULT_MIN_PROMO);
    if (!(Number(form.promoPercent) >= minPromo && Number(form.promoPercent) <= 100)) {
      throw new Error(`Percent must be at least ${minPromo}%.`);
    }
    // Compute the saved product before setState: React may defer the
    // updater, and the API sync/toast below must not depend on it running.
    const base = existingSlug
      ? (apiData?.products?.find((p) => p.slug === existingSlug) || db.products.find((p) => p.slug === existingSlug)
        || withShop(catalogProducts.find((p) => p.slug === existingSlug) || {}))
      : {};
    let slug = existingSlug || slugify(form.name);
    if (!existingSlug && (catalogProducts.some((p) => p.slug === slug) || db.products.some((p) => p.slug === slug))) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }
    const saved = {
      ...base, ...form, slug,
      shopSlug: db.shop.slug, shopName: db.shop.name,
      rating: base.rating || 0, reviews: base.reviews || 0,
      gallery: form.gallery?.length ? form.gallery : [form.image].filter(Boolean),
      specs: base.specs || { Brand: form.brand, Delivery: '2–4 working days', Returns: '7-day easy returns' },
    };
    if (isApiMode) {
      const path = existingSlug ? '/api/seller/products/' + encodeURIComponent(existingSlug) : '/api/seller/products';
      const response = await sellerFetch(path, {
        method: existingSlug ? 'PUT' : 'POST',
        body: JSON.stringify({ ...form, slug }),
      });
      if (!response.product?.slug) throw new Error('The server could not confirm the listing.');
      const product = response.product;
      setApiData(prev => prev?.products ? { ...prev, products: existingSlug
        ? prev.products.map(item => item.slug === existingSlug ? product : item)
        : [product, ...prev.products] } : prev);
      notifyShopsChanged();
      showToast(existingSlug ? 'Product updated.' : 'Product published.');
      return product;
    }
    setDb((prev) => {
      const products = [...prev.products];
      const idx = products.findIndex((p) => p.slug === slug);
      if (idx >= 0) products[idx] = saved; else products.unshift(saved);
      return { ...prev, products, deletedSlugs: prev.deletedSlugs.filter((s) => s !== slug) };
    });
    notifyShopsChanged();
    showToast(existingSlug
      ? 'Product updated.'
      : 'Product added to the local demo catalog.');
    return saved;
  }, [db, apiData?.products, apiData?.stats, sellerFetch, showToast]);

  const deleteProduct = useCallback(async (slug) => {
    if (isApiMode) {
      await sellerFetch('/api/seller/products/' + encodeURIComponent(slug), { method: 'DELETE' });
      setApiData(prev => prev?.products ? { ...prev, products: prev.products.filter(product => product.slug !== slug) } : prev);
    } else setDb((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.slug !== slug),
      deletedSlugs: [...new Set([...prev.deletedSlugs, slug])],
    }));
    notifyShopsChanged();
    showToast('Product removed from your shop.');
  }, [sellerFetch, showToast]);

  const updateOrderStatus = useCallback((orderNumber, status, reason) => {
    setDb((prev) => ({
      ...prev,
      orderItemStatus: { ...prev.orderItemStatus, [orderNumber]: status },
      orderCancelReason: status === 'Cancelled'
        ? { ...(prev.orderCancelReason || {}), [orderNumber]: reason }
        : prev.orderCancelReason,
      orderDeliveredAt: status === 'Delivered'
        ? { ...(prev.orderDeliveredAt || {}), [orderNumber]: prev.orderDeliveredAt?.[orderNumber] || new Date().toISOString() }
        : prev.orderDeliveredAt,
    }));
    sync(`/api/seller/orders/${orderNumber}`, 'PUT', { status, reason });
    showToast(status === 'Cancelled'
      ? `Order ${orderNumber} cancelled — stock restored.`
      : `Order ${orderNumber} marked ${status}.`);
  }, [sync, showToast]);

  const decideReturn = useCallback((id, status, note = '') => {
    let updated = null;
    setReturns((prev) => {
      const next = prev.map((r) => {
        if (r.id !== id && r.reference !== id) return r;
        updated = {
          ...r, status, decidedAt: new Date().toISOString(), decidedBy: 'seller',
          decisionNote: note || r.decisionNote || '',
          refundPaidAt: status === 'Refund paid' ? new Date().toISOString() : r.refundPaidAt,
          payoutAdjustmentNote: status === 'Approved'
            ? `Approved: ${r.payoutAdjustment} will be adjusted from the seller payout (refund ${r.refundAmount}, percent reversal ${r.commissionReversal}).`
            : status === 'Refund paid'
              ? `Refund paid by the seller: ${r.refundAmount} returned to the buyer; ${r.payoutAdjustment} adjusted from the seller payout.`
              : r.payoutAdjustmentNote,
        };
        return updated;
      });
      saveReturns(next);
      return next;
    });
    sync(`/api/seller/returns/${id}`, 'PUT', { status, note });
    showToast(status === 'Refund paid' ? 'Refund marked as paid.' : `Return request ${status.toLowerCase()}.`);
    return updated;
  }, [sync, showToast]);

  const saveShop = useCallback((patch) => {
    setDb((prev) => ({ ...prev, shop: { ...prev.shop, ...patch } }));
    sync('/api/seller/shop', 'PUT', patch);
    notifyShopsChanged();
    showToast('Shop settings saved.');
  }, [sync, showToast]);

  const savePayoutMethod = useCallback((payoutMethod) => {
    setDb((prev) => ({ ...prev, payoutMethod }));
    sync('/api/seller/shop', 'PUT', { payoutMethod });
    showToast('Payout method saved.');
  }, [sync, showToast]);

  // ---- Derived seller data (demo computation; API data wins when present) ----
  const minPromoPercent = useMemo(() => {
    if (apiData?.stats?.stats?.minPromoPercent !== undefined) return Number(apiData.stats.stats.minPromoPercent);
    const adminDb = load('jayva:adminDb:v1', null);
    const value = Number(adminDb?.settings?.minPromoPercent);
    return Number.isFinite(value) && value >= 0 && value <= 100 ? value : DEFAULT_MIN_PROMO;
  }, [db, apiData]);

  const payoutSchedule = useMemo(() => {
    if (apiData?.earnings?.payoutSchedule) return apiData.earnings.payoutSchedule;
    if (apiData?.stats?.stats?.payoutSchedule) return apiData.stats.stats.payoutSchedule;
    const adminDb = load('jayva:adminDb:v1', null);
    return adminDb?.settings?.payoutSchedule || 'weekly';
  }, [db, apiData]);

  const myProducts = useMemo(() => {
    if (isApiMode) return apiData?.products ?? [];
    const overrides = new Map(db.products.map((p) => [p.slug, p]));
    const mine = catalogProducts
      .map((p) => withPromo(withShop(p)))
      .filter((p) => p.shopSlug === db.shop.slug && !db.deletedSlugs.includes(p.slug))
      .map((p) => overrides.get(p.slug) || p);
    const extra = db.products.filter((p) => !catalogProducts.some((c) => c.slug === p.slug));
    return [...extra, ...mine];
  }, [db, apiData]);

  const myOrders = useMemo(() => {
    if (apiData?.orders) return [...apiData.orders].sort((a, b) => String(b.date).localeCompare(String(a.date)));
    const storeOrders = load('jayva:orders', []);
    const all = [...storeOrders, ...seedSellerOrders()];
    const seen = new Set();
    const result = [];
    for (const order of all) {
      if (seen.has(order.orderNumber)) continue;
      seen.add(order.orderNumber);
      const items = (order.items || [])
        .map((i) => ({ ...i, promoPercent: i.promoPercent ?? withPromo(catalogProducts.find((p) => p.slug === i.slug) || {}).promoPercent ?? 3, shopSlug: i.shopSlug || withShop(catalogProducts.find((p) => p.slug === i.slug) || { category: '' }).shopSlug }))
        .filter((i) => i.shopSlug === db.shop.slug)
        .map((i) => ({ ...i, itemStatus: db.orderItemStatus[order.orderNumber] || i.itemStatus || order.status }));
      if (!items.length) continue;
      const itemsTotal = items.reduce((s, i) => s + i.price * i.qty, 0);
      result.push({
        ...order, items, itemsTotal, itemStatus: items[0].itemStatus,
        cancelReason: db.orderCancelReason?.[order.orderNumber] || order.cancelReason || null,
        deliveredAt: db.orderDeliveredAt?.[order.orderNumber] || order.deliveredAt || null,
      });
    }
    return result.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [db, apiData]);

  const [payoutClock, setPayoutClock] = useState(() => Date.now());
  const earnings = useMemo(() => {
    if (apiData?.earnings) return apiData.earnings;
    // Katauti har item ke apne promoted percent se — sale par kategi.
    const delivered = myOrders.filter((o) => o.itemStatus === 'Delivered');
    const inProgress = myOrders.filter((o) => ['Pending', 'Confirmed', 'On the way'].includes(o.itemStatus));
    const grossDelivered = delivered.reduce((sum, o) => sum + o.itemsTotal, 0);
    const grossPending = inProgress.reduce((sum, o) => sum + o.itemsTotal, 0);
    const commissionOf = (orders) => orders.reduce(
      (sum, o) => sum + o.items.reduce((m, i) => m + commissionForItem(i), 0), 0);
    const commissionCharged = commissionOf(delivered);
    const commissionPending = commissionOf(inProgress);
    const paidOut = db.payouts.filter((pay) => pay.status === 'Paid').reduce((sum, pay) => sum + pay.amount, 0);
    const ownReturns = returns.filter((r) => r.shopSlug === db.shop.slug);
    const returnAdjustments = ownReturns
      .filter((r) => ['Approved', 'Refund paid'].includes(r.status))
      .reduce((sum, r) => sum + Number(r.payoutAdjustment || 0), 0);
    const totalEarned = grossDelivered - commissionCharged - returnAdjustments;
    const breakdown = myOrders.map((o) => {
      const baseInfo = payoutInfoForOrder(o, db.payouts, payoutSchedule, payoutClock);
      const returnAdjustment = ownReturns
        .filter((r) => r.orderNumber === o.orderNumber && ['Approved', 'Refund paid'].includes(r.status))
        .reduce((sum, r) => sum + Number(r.payoutAdjustment || 0), 0);
      const info = { ...baseInfo, returnAdjustment, net: baseInfo.net - returnAdjustment };
      return {
        orderNumber: o.orderNumber, date: o.date, itemStatus: o.itemStatus,
        itemsTotal: o.itemsTotal, commission: info.commission,
        returnAdjustment: info.returnAdjustment || 0,
        returnAdjustmentNote: info.returnAdjustment ? 'Approved return/refund adjusted from the payout.' : '',
        net: info.net,
        deliveredAt: info.deliveredAt, payoutDueDate: info.payoutDueDate,
        payoutStatus: info.payoutStatus, payoutReference: info.payoutReference, paidAt: info.paidAt,
        items: o.items.map((i) => ({
          slug: i.slug, name: i.name, price: i.price, qty: i.qty,
          promoPercent: Number(i.promoPercent ?? DEFAULT_MIN_PROMO),
          commission: commissionForItem(i),
        })),
      };
    });
    return {
      minPromoPercent,
      payoutSchedule,
      payoutScheduleDays: payoutScheduleDays(payoutSchedule),
      payoutScheduleLabel: payoutScheduleLabel(payoutSchedule),
      grossSales: grossDelivered + grossPending,
      commissionCharged,
      commissionPending,
      returnAdjustments,
      totalEarned,
      pending: breakdown.filter((o) => o.payoutStatus === 'Pending').reduce((sum, o) => sum + o.net, 0),
      pendingGross: grossPending,
      paidOut,
      available: breakdown.filter((o) => o.payoutStatus === 'Available').reduce((sum, o) => sum + o.net, 0),
      payouts: db.payouts,
      orderBreakdown: breakdown,
    };
  }, [myOrders, db.payouts, db.shop.slug, returns, minPromoPercent, payoutSchedule, apiData, payoutClock]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    let timer;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || !active) return;
      window.clearTimeout(timer);
      setPayoutClock(Date.now());
      if (!isApiMode) return;
      refreshing = true;
      try {
        const updated = await sellerFetch('/api/seller/earnings');
        if (active) setApiData((previous) => previous && { ...previous, earnings: updated });
      } catch {
        if (active) timer = window.setTimeout(refresh, 30_000);
      } finally {
        refreshing = false;
      }
    };
    const nextDue = (earnings.orderBreakdown || []).reduce((next, order) => {
      const due = order.payoutDueDate && Date.parse(order.payoutDueDate);
      return order.payoutStatus === 'Pending' && due ? Math.min(next, due) : next;
    }, Infinity);
    if (Number.isFinite(nextDue)) {
      timer = window.setTimeout(refresh, Math.max(nextDue - Date.now() + 250, 5_000));
    }
    window.addEventListener('focus', refresh);
    return () => {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [earnings.orderBreakdown, sellerFetch, session]);

  const stats = useMemo(() => {
    if (apiData?.stats?.stats) return { ...apiData.stats.stats, salesLast14Days: apiData.stats.salesLast14Days || [], topProducts: apiData.stats.topProducts || [] };
    const live = myOrders.filter((o) => o.itemStatus !== 'Cancelled');
    const salesLast14Days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(Date.now() - (13 - i) * day);
      const key = d.toISOString().slice(0, 10);
      const dayOrders = live.filter((o) => String(o.date).slice(0, 10) === key);
      return {
        date: key,
        label: d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
        revenue: dayOrders.reduce((s, o) => s + o.itemsTotal, 0),
        orders: dayOrders.length,
      };
    });
    const byProduct = new Map();
    for (const o of live) for (const i of o.items) {
      const row = byProduct.get(i.slug) || { slug: i.slug, name: i.name, image: i.image, qty: 0, revenue: 0 };
      row.qty += i.qty; row.revenue += i.price * i.qty;
      byProduct.set(i.slug, row);
    }
    return {
      totalSales: live.reduce((s, o) => s + o.itemsTotal, 0),
      totalOrders: myOrders.length,
      totalProducts: myProducts.length,
      // Shop visitors (anonymous): demo numbers + is device ke asal
      // shop/product page views. API mode mein server counts aate hain.
      shopVisitors: demoShopVisitors(db.shop.slug, loadLocalVisits(), myProducts),
      pendingOrders: myOrders.filter((o) => o.itemStatus === 'Pending').length,
      lowStock: myProducts.filter((p) => !p.unlimited && p.stock > 0 && p.stock <= 5),
      soldOut: myProducts.filter((p) => !p.unlimited && p.stock <= 0),
      salesLast14Days,
      topProducts: [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    };
  }, [myOrders, myProducts, apiData, db.shop.slug]);

  const value = {
    db, shop: db.shop, session, authReady, source, toast, showToast,
    myProducts, myOrders, earnings, stats, minPromoPercent, payoutSchedule,
    returns: returns.filter((r) => r.shopSlug === db.shop.slug),
    decideReturn,
    register, login, demoLogin, logout,
    saveProduct, deleteProduct, updateOrderStatus, saveShop, savePayoutMethod,
    isDemoMode: !isSupabaseConfigured,
  };
  return <SellerContext.Provider value={value}>{children}</SellerContext.Provider>;
}
