import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { products as catalogProducts, categories as catalogCategories } from '../data/catalog.js';
import { demoShops, withShop } from '../data/shops.js';
import { withPromo, commissionForItem, payoutInfoForOrder } from '../lib/promo.js';
import { loadReturns } from '../lib/orders.js';
import { isApiMode } from '../lib/api.js';
import { demoShopVisitors } from '../lib/visitors.js';
import { observeAuthSession } from '../lib/auth-observer.js';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';

// Admin data layer.
// Demo mode (no Supabase env): everything lives in localStorage so Juanid can
// see and keep his changes on this device. API/Supabase mode: the same state
// shape is loaded from /api/admin/* with the admin token, and every mutation
// is also sent to the API (which enforces the admin role server-side).
const AdminContext = createContext(null);
export const useAdmin = () => useContext(AdminContext);

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const DB_KEY = 'jayva:adminDb:v1';
const SESSION_KEY = 'jayva:adminSession:v1';
const day = 86400000;

const load = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } };

export const ORDER_STATUSES = ['Pending', 'Confirmed', 'On the way', 'Delivered', 'Cancelled'];
// Main Admin (Juanid): protected forever — nobody can delete or demote
// this account. Only the Main Admin manages other Admin accounts.
export const MAIN_ADMIN_EMAIL = 'myjaanjunaidtayyab756@gmail.com';
export const isMainAdminEmail = (email) => String(email || '').trim().toLowerCase() === MAIN_ADMIN_EMAIL;
export const DEFAULT_PAYMENT_METHOD = {
  accountTitle: '',
  bankName: '',
  ibanOrAccountNumber: '',
  merchantId: '',
  gatewayConnected: false,
  cardMode: 'test',
  updatedAt: null,
};
export const DEFAULT_SETTINGS = {
  storeName: 'JAYVA',
  tagline: 'Shop Smart. Live Better.',
  announcement: 'Free delivery across Pakistan on orders over Rs. 5,000',
  deliveryFee: 250,
  freeDeliveryOver: 5000,
  contactEmail: 'support@jayva.pk',
  contactPhone: '',
  minPromoPercent: 3, // platform minimum promoted percent (seller may give more)
  payoutSchedule: 'weekly', // Admin decides: daily | 2days | weekly (default: one week)
};

function seedDb() {
  const demoOrder = (n, daysAgo, status, name, city, picks) => {
    const items = picks.map(([idx, qty]) => {
      const p = withPromo(withShop(catalogProducts[idx]));
      return { slug: p.slug, name: p.name, image: p.image, price: p.price, qty, promoPercent: p.promoPercent, shopSlug: p.shopSlug, shopName: p.shopName, itemStatus: status };
    });
    const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    const delivery = subtotal >= 5000 ? 0 : 250;
    return {
      orderNumber: `JV-DEMO${String(n).padStart(3, '0')}`,
      date: new Date(Date.now() - daysAgo * day).toISOString(),
      status,
      customer: { name, phone: '0300-0000000', address: 'Demo address', city, email: `${name.split(' ')[0].toLowerCase()}@example.com` },
      items, subtotal, delivery, total: subtotal + delivery,
      payment: 'Card payment (Test mode)', paymentStatus: 'Paid (test)', estimatedDeliveryDays: null, customerMessage: '', stockRestored: false,
      deliveredAt: status === 'Delivered' ? new Date(Date.now() - daysAgo * day).toISOString() : null,
    };
  };
  const orders = [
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
  ];
  // Real orders placed on the storefront in this browser join the admin list.
  const storeOrders = load('jayva:orders', []);
  for (const o of storeOrders) {
    if (!orders.some((x) => x.orderNumber === o.orderNumber)) orders.unshift(o);
  }
  const customers = [
    { id: 'demo-admin', name: 'JAYVA Main Admin', email: MAIN_ADMIN_EMAIL, phone: '', city: 'Lahore', role: 'admin', isMainAdmin: true, createdAt: new Date(Date.now() - 60 * day).toISOString() },
    ...orders.slice(0, 8).map((o, i) => ({
      id: `demo-customer-${i + 1}`,
      name: o.customer.name, email: o.customer.email || '', phone: o.customer.phone || '',
      city: o.customer.city || '', role: 'customer',
      createdAt: new Date(Date.now() - (30 - i * 3) * day).toISOString(),
    })),
  ];
  const sellerDb = load('jayva:sellerDb:v1', null);
  const shops = demoShops.map((s) => ({ ...s }));
  if (sellerDb?.shop?.slug && !shops.some((s) => s.slug === sellerDb.shop.slug)) shops.push({ ...sellerDb.shop });
  // Demo payouts already paid (oldest delivered TechBazaar orders, exact nets).
  const payouts = [];
  orders.filter((o) => o.status === 'Delivered' && o.items.some((i) => i.shopSlug === 'techbazaar-pk'))
    .slice(1)
    .forEach((order, idx) => {
      const items = order.items.filter((i) => i.shopSlug === 'techbazaar-pk');
      const gross = items.reduce((sum, i) => sum + i.price * i.qty, 0);
      const commission = items.reduce((sum, i) => sum + commissionForItem(i), 0);
      const returnAdjustment = 0;
      const paidAt = new Date(new Date(order.date).getTime() + 7 * day).toISOString();
      payouts.push({
        id: `pay-demo-${idx + 1}`, reference: `JV-PAY-${1001 + idx}`, shopSlug: 'techbazaar-pk',
        shopName: 'TechBazaar PK', date: paidAt, paidAt, dueDate: paidAt,
        amount: gross - commission - returnAdjustment, gross, commission, returnAdjustment,
        method: 'Bank transfer', status: 'Paid',
        orderNumbers: [order.orderNumber],
      });
    });
  return {
    payouts,
    returns: loadReturns(),
    shops,
    products: catalogProducts.map((p) => ({ ...withPromo(withShop(p)), active: true })),
    categories: catalogCategories.map((c) => ({ ...c })),
    orders,
    customers,
    paymentMethod: { ...DEFAULT_PAYMENT_METHOD },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function AdminProvider({ children }) {
  const [db, setDb] = useState(() => {
    const existing = load(DB_KEY, null);
    if (!existing) return seedDb();
    // Backfill shops/settings for admin DBs saved before the seller side.
    const seeded = seedDb();
    // A shop registered on this device after the admin DB was first saved
    // must still appear here so Admin can approve it.
    const sellerShop = load('jayva:sellerDb:v1', null)?.shop;
    const shops = existing.shops?.length ? [...existing.shops] : seeded.shops;
    if (sellerShop?.slug && !shops.some((s) => s.slug === sellerShop.slug)) shops.push({ ...sellerShop });
    return {
      ...existing,
      // Main Admin record: older saved DBs carry the demo alias email.
      customers: (existing.customers?.length ? existing.customers : seeded.customers).map((c) => (
        c.id === 'demo-admin' || isMainAdminEmail(c.email)
          ? { ...c, name: c.name === 'JAYVA Admin' ? 'JAYVA Main Admin' : c.name, email: MAIN_ADMIN_EMAIL, role: 'admin', isMainAdmin: true }
          : { ...c, isMainAdmin: false }
      )),
      returns: existing.returns?.length ? existing.returns : seeded.returns,
      shops,
      paymentMethod: { ...DEFAULT_PAYMENT_METHOD, ...(existing.paymentMethod || {}), gatewayConnected: false, cardMode: 'test' },
      payouts: existing.payouts?.length ? existing.payouts : seeded.payouts,
      // Payout default is now ONE WEEK: migrate the old 2-day default
      // unless the Admin explicitly chose a schedule in Settings.
      settings: {
        ...DEFAULT_SETTINGS, ...(existing.settings || {}),
        ...(!existing.settings?.payoutScheduleSetByAdmin
          ? { payoutSchedule: 'weekly' } : {}),
      },
    };
  });
  const [session, setSession] = useState(() => load(SESSION_KEY, null));
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [source, setSource] = useState(isApiMode ? 'api-pending' : 'demo');
  const [apiStats, setApiStats] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => save(DB_KEY, db), [db]);
  useEffect(() => save(SESSION_KEY, session), [session]);

  // Persistent Admin login (Supabase mode): restore the saved session on
  // refresh/reopen, keep the stored token fresh on auto-refresh, and only
  // end the session on an explicit Sign out.
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    return observeAuthSession(supabase.auth, async (authSession, event, isCurrent) => {
      const stored = load(SESSION_KEY, null);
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
        // Session saved by Supabase but local Admin record missing: rebuild
        // it (Admin role verified) so Admin is not asked to log in again.
        const { data: profile } = await supabase.from('profiles').select('role,name,email').eq('id', authSession.user.id).maybeSingle();
        if (!isCurrent()) return;
        if (profile?.role === 'admin') {
          setSession({ email: profile.email || email, name: profile.name || 'Admin', role: 'admin', isMainAdmin: isMainAdminEmail(profile.email || email), mode: 'supabase', token: authSession.access_token });
        } else setSession(null);
      }
      if (isCurrent()) setAuthReady(true);
    }, () => { setSession(null); setAuthReady(true); });
  }, []);

  const adminFetch = useCallback(async (path, options = {}) => {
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

  // In API mode, load the live admin data once an admin session exists.
  useEffect(() => {
    if (!isApiMode || !session?.token) return;
    (async () => {
      try {
        const [p, o, c, s, st, cats, shopsRes, payoutsRes, returnsRes, paymentMethodRes] = await Promise.all([
          adminFetch('/api/admin/products'),
          adminFetch('/api/admin/orders'),
          adminFetch('/api/admin/customers'),
          adminFetch('/api/admin/settings'),
          adminFetch('/api/admin/stats').catch(() => null),
          adminFetch('/api/admin/categories').catch(() => null),
          adminFetch('/api/admin/shops').catch(() => null),
          adminFetch('/api/admin/payouts').catch(() => null),
          adminFetch('/api/admin/returns').catch(() => null),
          adminFetch('/api/admin/payment-method').catch(() => null),
        ]);
        if (st?.stats) setApiStats(st);
        setDb((prev) => ({
          ...prev,
          products: p.products?.length ? p.products : prev.products,
          categories: cats?.categories?.length ? cats.categories : (p.categories?.length ? p.categories : prev.categories),
          orders: o.orders || prev.orders,
          customers: c.customers || prev.customers,
          settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) },
          shops: shopsRes?.shops?.length ? shopsRes.shops : prev.shops,
          payouts: payoutsRes?.payouts || prev.payouts,
          payoutSellers: payoutsRes?.sellers || null,
          returns: returnsRes?.returns || prev.returns,
          paymentMethod: paymentMethodRes?.paymentMethod
            ? { ...DEFAULT_PAYMENT_METHOD, ...paymentMethodRes.paymentMethod, gatewayConnected: false, cardMode: 'test' }
            : prev.paymentMethod,
        }));
        setSource('api');
      } catch {
        setSource('demo-fallback');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token]);

  // Best-effort API sync for mutations; local state stays the UI source of truth.
  const sync = useCallback((path, method, body) => {
    if (!isApiMode || !session?.token) return;
    adminFetch(path, { method, body: body ? JSON.stringify(body) : undefined })
      .catch((e) => showToast(`Saved on this device. API sync failed: ${e.message}`));
  }, [adminFetch, session, showToast]);

  const login = useCallback(async (email, password) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (isSupabaseConfigured) {
      const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (error?.code === 'email_not_confirmed') throw new Error('Verify your JAYVA email address before signing in.');
      if (error || !data.session) throw new Error('Invalid admin email or password.');
      const { data: profile } = await supabase.from('profiles').select('role,name,email').eq('id', data.user.id).maybeSingle();
      if (profile?.role !== 'admin') {
        await supabase.auth.signOut();
        throw new Error('This account does not have admin access.');
      }
      const next = { email: profile.email || cleanEmail, name: profile.name || 'Admin', role: 'admin', isMainAdmin: isMainAdminEmail(profile.email || cleanEmail), mode: 'supabase', token: data.session.access_token };
      setSession(next);
      return next;
    }
    if (isApiMode) {
      try {
        const r = await fetch(`${API_URL}/api/admin/login`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || 'Invalid admin email or password.');
        const next = { email: body.admin.email, name: body.admin.name, role: 'admin', isMainAdmin: Boolean(body.admin.isMainAdmin) || isMainAdminEmail(body.admin.email), mode: 'demo-api', token: body.token };
        setSession(next);
        return next;
      } catch (e) {
        if (/Invalid|access/.test(e.message)) throw e;
        // API unreachable: fall through to local demo check below.
      }
    }
    if (!['admin@jayva.pk', MAIN_ADMIN_EMAIL].includes(cleanEmail) || password !== 'admin123') {
      throw new Error('Invalid admin email or password.');
    }
    // The demo session IS the Main Admin session.
    const next = { email: MAIN_ADMIN_EMAIL, name: 'JAYVA Main Admin', role: 'admin', isMainAdmin: true, mode: 'demo', token: 'demo-admin-token' };
    setSession(next);
    return next;
  }, []);

  const demoLogin = useCallback(() => login('admin@jayva.pk', 'admin123'), [login]);

  const logout = useCallback(async () => {
    if (isSupabaseConfigured) { try { await supabase.auth.signOut(); } catch { /* ignore */ } }
    setSession(null);
  }, []);

  const slugify = (text) => String(text || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

  const saveProduct = useCallback((form, existingSlug) => {
    let saved = null;
    setDb((prev) => {
      const products = [...prev.products];
      if (existingSlug) {
        const idx = products.findIndex((p) => p.slug === existingSlug);
        if (idx < 0) return prev;
        saved = { ...products[idx], ...form, slug: existingSlug };
        products[idx] = saved;
      } else {
        let slug = slugify(form.slug || form.name);
        if (products.some((p) => p.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
        saved = { id: Math.max(0, ...products.map((p) => p.id || 0)) + 1, rating: 0, reviews: 0, specs: {}, ...form, slug };
        products.unshift(saved);
      }
      return { ...prev, products };
    });
    if (saved) {
      sync(existingSlug ? `/api/admin/products/${existingSlug}` : '/api/admin/products', existingSlug ? 'PUT' : 'POST', saved);
      showToast(existingSlug ? 'Product updated.' : 'Product added.');
    }
    return saved;
  }, [sync, showToast]);

  const deleteProduct = useCallback((slug) => {
    setDb((prev) => ({ ...prev, products: prev.products.filter((p) => p.slug !== slug) }));
    sync(`/api/admin/products/${slug}`, 'DELETE');
    showToast('Product deleted.');
  }, [sync, showToast]);

  const saveCategory = useCallback((form, existingSlug) => {
    let saved = null;
    setDb((prev) => {
      const categories = [...prev.categories];
      if (existingSlug) {
        const idx = categories.findIndex((c) => c.slug === existingSlug);
        if (idx < 0) return prev;
        saved = { ...categories[idx], ...form, slug: existingSlug };
        categories[idx] = saved;
      } else {
        const slug = slugify(form.slug || form.name);
        if (categories.some((c) => c.slug === slug)) { showToast('A category with this name already exists.'); return prev; }
        saved = { ...form, slug };
        categories.push(saved);
      }
      return { ...prev, categories };
    });
    if (saved) {
      sync(existingSlug ? `/api/admin/categories/${existingSlug}` : '/api/admin/categories', existingSlug ? 'PUT' : 'POST', saved);
      showToast(existingSlug ? 'Category updated.' : 'Category added.');
    }
    return saved;
  }, [sync, showToast]);

  const deleteCategory = useCallback((slug) => {
    let blocked = false;
    setDb((prev) => {
      if (prev.products.some((p) => p.category === slug)) { blocked = true; return prev; }
      return { ...prev, categories: prev.categories.filter((c) => c.slug !== slug) };
    });
    if (blocked) { showToast('Move or delete this category\'s products first.'); return false; }
    sync(`/api/admin/categories/${slug}`, 'DELETE');
    showToast('Category deleted.');
    return true;
  }, [sync, showToast]);

  const updateOrder = useCallback(async (orderNumber, patch) => {
    if (isApiMode) {
      try {
        const { order } = await adminFetch('/api/admin/orders/' + encodeURIComponent(orderNumber), {
          method: 'PUT', body: JSON.stringify(patch),
        });
        if (!order?.orderNumber) throw new Error('Order update was not confirmed.');
        setDb(prev => ({ ...prev, orders: prev.orders.map(o => o.orderNumber === orderNumber ? order : o) }));
        showToast('Order updated.');
        return true;
      } catch (error) {
        showToast(error.message);
        return false;
      }
    }
    setDb((prev) => {
      const orders = prev.orders.map((o) => ({ ...o }));
      const order = orders.find((o) => o.orderNumber === orderNumber);
      if (!order) return prev;
      let products = prev.products;
      if (patch.status === 'Cancelled' && !order.stockRestored) {
        // Cancel restores stock exactly once.
        products = prev.products.map((p) => {
          const item = order.items.find((i) => i.slug === p.slug);
          return item && !p.unlimited ? { ...p, stock: (p.stock || 0) + item.qty } : p;
        });
        order.stockRestored = true;
      }
      Object.assign(order, patch);
      if (patch.status === 'Cancelled') {
        order.cancelledBy = order.cancelledBy || 'admin';
        order.cancelledAt = order.cancelledAt || new Date().toISOString();
        order.items = order.items.map((i) => ({ ...i, itemStatus: 'Cancelled' }));
      }
      if (patch.status === 'Delivered' && !order.deliveredAt) {
        order.deliveredAt = new Date().toISOString();
        order.items = order.items.map((i) => ({ ...i, itemStatus: 'Delivered', deliveredAt: order.deliveredAt }));
      }
      return { ...prev, orders, products };
    });
    showToast('Order updated.');
    return true;
  }, [adminFetch, showToast]);

  // Admin management: ONLY the Main Admin can make/remove Admins or delete
  // accounts, and the Main Admin account itself can never be deleted or
  // demoted — enforced here, in the API and in the database trigger.
  const setCustomerRole = useCallback(async (customer, role) => {
    if (!session?.isMainAdmin && !isMainAdminEmail(session?.email)) {
      showToast('Only the Main Admin can manage Admin accounts.');
      return false;
    }
    if (isMainAdminEmail(customer?.email)) {
      showToast('The Main Admin account is protected and cannot be demoted.');
      return false;
    }
    let result;
    try {
      result = isApiMode ? await adminFetch(`/api/admin/customers/${encodeURIComponent(customer.id)}`, {
        method: 'PUT', body: JSON.stringify({ role }),
      }) : null;
    } catch (error) {
      showToast(error.message);
      return false;
    }
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => (c.id === customer.id
        ? { ...c, ...result?.customer, role: result?.customer?.role ?? (role === 'admin' ? 'admin' : (c.role === 'seller' ? 'seller' : 'customer')) }
        : c)),
    }));
    showToast(role === 'admin' ? `${customer.name} is now an Admin.` : `Admin access removed from ${customer.name}.`);
    return true;
  }, [session, adminFetch, showToast]);

  const grantAdminByEmail = useCallback(async (email) => {
    if (!session?.isMainAdmin && !isMainAdminEmail(session?.email)) {
      throw new Error('Only the Main Admin can grant access.');
    }
    if (!isApiMode) {
      const customer = db.customers.find(item => item.email?.toLowerCase() === email);
      if (!customer) throw new Error('No JAYVA account uses that email.');
      if (customer.role !== 'admin') await setCustomerRole(customer, 'admin');
      return { alreadyAdmin: customer.role === 'admin' };
    }
    const result = await adminFetch('/api/admin/access', { method: 'POST', body: JSON.stringify({ email }) });
    if (result.customer?.role !== 'admin') throw new Error('Admin access could not be confirmed.');
    setDb(prev => ({ ...prev, customers: prev.customers.map(customer =>
      customer.id === result.customer.id ? { ...customer, ...result.customer } : customer) }));
    return result;
  }, [adminFetch, db.customers, session, setCustomerRole]);

  const deleteCustomer = useCallback((customer) => {
    if (!session?.isMainAdmin && !isMainAdminEmail(session?.email)) {
      showToast('Only the Main Admin can delete accounts.');
      return false;
    }
    if (isMainAdminEmail(customer?.email)) {
      showToast('The Main Admin account is protected and cannot be deleted.');
      return false;
    }
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.filter((c) => c.id !== customer.id),
    }));
    sync(`/api/admin/customers/${customer.id}`, 'DELETE');
    showToast(`${customer.name} account deleted.`);
    return true;
  }, [session, sync, showToast]);


  // Kis seller ko kitna payout dena hai — due date aur status ke saath.
  const payoutSellers = useMemo(() => {
    if (db.payoutSellers?.length && source === 'api') return db.payoutSellers;
    const schedule = db.settings.payoutSchedule || 'weekly';
    return (db.shops || []).map((shop) => {
      const shopPayouts = (db.payouts || []).filter((pay) => pay.shopSlug === shop.slug);
      const mine = db.orders
        .map((order) => {
          const items = (order.items || []).filter((i) => i.shopSlug === shop.slug);
          if (!items.length) return null;
          const sellerOrder = {
            ...order, items,
            itemsTotal: items.reduce((sum, i) => sum + i.price * i.qty, 0),
            itemStatus: items[0].itemStatus || order.status,
          };
          const baseInfo = payoutInfoForOrder(sellerOrder, shopPayouts, schedule);
          const returnAdjustment = (db.returns || [])
            .filter((r) => r.orderNumber === order.orderNumber && r.shopSlug === shop.slug
              && ['Approved', 'Refund paid'].includes(r.status))
            .reduce((sum, r) => sum + Number(r.payoutAdjustment || 0), 0);
          return {
            order: sellerOrder,
            info: { ...baseInfo, returnAdjustment, net: baseInfo.net - returnAdjustment },
          };
        })
        .filter(Boolean);
      const available = mine.filter((x) => x.info.payoutStatus === 'Available');
      const pending = mine.filter((x) => x.info.payoutStatus === 'Pending');
      return {
        shopSlug: shop.slug, shopName: shop.name, ownerName: shop.ownerName, city: shop.city,
        payoutMethod: shop.payoutMethod || null,
        availableAmount: available.reduce((sum, x) => sum + x.info.net, 0),
        availableOrders: available.map((x) => x.order.orderNumber),
        earliestDueDate: available.map((x) => x.info.payoutDueDate).sort()[0] || null,
        pendingAmount: pending.reduce((sum, x) => sum + x.info.net, 0),
        nextDueDate: pending.map((x) => x.info.payoutDueDate).filter(Boolean).sort()[0] || null,
        paidOut: shopPayouts.filter((pay) => pay.status === 'Paid').reduce((sum, pay) => sum + pay.amount, 0),
        returnAdjustments: (db.returns || [])
          .filter((r) => r.shopSlug === shop.slug && ['Approved', 'Refund paid'].includes(r.status))
          .reduce((sum, r) => sum + Number(r.payoutAdjustment || 0), 0),
        pendingReturns: (db.returns || [])
          .filter((r) => r.shopSlug === shop.slug && r.status === 'Pending').length,
      };
    });
  }, [db, source]);

  const markSellerPaid = useCallback((shopSlug) => {
    const summary = payoutSellers.find((x) => x.shopSlug === shopSlug);
    if (!summary || summary.availableAmount <= 0) {
      showToast('This seller has no payout due yet.');
      return null;
    }
    const shop = (db.shops || []).find((x) => x.slug === shopSlug);
    const orders = summary.availableOrders
      .map((n) => db.orders.find((o) => o.orderNumber === n)).filter(Boolean);
    const gross = orders.reduce((sum, o) => sum
      + o.items.filter((i) => i.shopSlug === shopSlug).reduce((m, i) => m + i.price * i.qty, 0), 0);
    const commission = orders.reduce((sum, o) => sum
      + o.items.filter((i) => i.shopSlug === shopSlug).reduce((m, i) => m + commissionForItem(i), 0), 0);
    const returnAdjustment = orders.reduce((sum, o) => sum + (db.returns || [])
      .filter((r) => r.orderNumber === o.orderNumber && r.shopSlug === shopSlug
        && ['Approved', 'Refund paid'].includes(r.status))
      .reduce((m, r) => m + Number(r.payoutAdjustment || 0), 0), 0);
    const payout = {
      id: `pay-${Date.now().toString(36)}`,
      reference: `JV-PAY-${Date.now().toString(36).toUpperCase()}`,
      shopSlug, shopName: shop?.name || shopSlug,
      date: new Date().toISOString(), paidAt: new Date().toISOString(),
      dueDate: summary.earliestDueDate,
      amount: gross - commission - returnAdjustment, gross, commission, returnAdjustment,
      method: 'Bank transfer',
      status: 'Paid', orderNumbers: summary.availableOrders,
    };
    setDb((prev) => ({ ...prev, payouts: [payout, ...(prev.payouts || [])], payoutSellers: null }));
    sync('/api/admin/payouts', 'POST', { shopSlug });
    showToast(`${payout.shopName} payout marked as Paid.`);
    return payout;
  }, [payoutSellers, db, sync, showToast]);

  const setShopStatus = useCallback((slug, status) => {
    setDb((prev) => ({
      ...prev,
      shops: (prev.shops || []).map((s) => (s.slug === slug ? { ...s, status } : s)),
    }));
    sync(`/api/admin/shops/${slug}`, 'PUT', { status });
    // Mirror the decision into the seller's own on-device shop record so
    // approval unlocks listing for that seller right away.
    const sellerDb = load('jayva:sellerDb:v1', null);
    if (sellerDb?.shop?.slug === slug) {
      save('jayva:sellerDb:v1', { ...sellerDb, shop: { ...sellerDb.shop, status } });
    }
    window.dispatchEvent(new Event('jayva:shops-changed'));
    showToast(status === 'suspended' ? 'Shop suspended — its products are hidden.' : `Shop ${status}.`);
  }, [sync, showToast]);

  // Admin deletes a rule-breaking seller's account: shop + all listings
  // gone, pending payout forfeited (JAYVA will not pay it) — including a
  // seller who took orders and did not deliver them. On next login the
  // seller sees: "You broke the platform rules, so JAYVA has deleted your account."
  const deleteShop = useCallback((slug) => {
    const shop = (db.shops || []).find((s) => s.slug === slug);
    const summary = payoutSellers.find((x) => x.shopSlug === slug);
    const forfeitedAmount = (summary?.availableAmount || 0) + (summary?.pendingAmount || 0);
    setDb((prev) => ({
      ...prev,
      shops: (prev.shops || []).filter((s) => s.slug !== slug),
      products: prev.products.filter((product) => product.shopSlug !== slug),
      payoutSellers: null,
      deletedSellers: [
        ...(prev.deletedSellers || []).filter((d) => d.slug !== slug),
        { slug, email: (shop?.email || '').toLowerCase(), name: shop?.name || slug,
           deletedAt: new Date().toISOString(), payoutForfeited: forfeitedAmount },
      ],
      payouts: forfeitedAmount > 0 ? [{
        id: `pay-forfeit-${Date.now().toString(36)}`,
        reference: `JV-FORFEIT-${Date.now().toString(36).toUpperCase()}`,
        shopSlug: slug, shopName: shop?.name || slug,
        date: new Date().toISOString(), paidAt: null, dueDate: null,
        amount: forfeitedAmount, gross: forfeitedAmount, commission: 0,
        returnAdjustment: 0, method: 'Bank transfer', status: 'Forfeited', orderNumbers: [],
      }, ...(prev.payouts || [])] : prev.payouts,
    }));
    sync(`/api/admin/shops/${slug}`, 'DELETE');
    // Mirror into the seller's on-device record so their next login on this
    // browser shows the rules message and listings disappear.
    const sellerDb = load('jayva:sellerDb:v1', null);
    if (sellerDb?.shop?.slug === slug) {
      save('jayva:sellerDb:v1', { ...sellerDb, accountDeleted: true, products: [], deletedSlugs: [] });
      try { localStorage.removeItem('jayva:sellerSession:v1'); } catch { /* ignore */ }
    }
    window.dispatchEvent(new Event('jayva:shops-changed'));
    showToast(`Account deleted — shop and listings removed${forfeitedAmount > 0 ? `, pending payout forfeited` : ''}.`);
  }, [db.shops, payoutSellers, sync, showToast]);

  const savePaymentMethod = useCallback((form) => {
    const paymentMethod = {
      accountTitle: String(form.accountTitle || '').trim(),
      bankName: String(form.bankName || '').trim(),
      ibanOrAccountNumber: String(form.ibanOrAccountNumber || '').replace(/\s+/g, '').toUpperCase(),
      merchantId: String(form.merchantId || '').trim(),
      gatewayConnected: false,
      cardMode: 'test',
      updatedAt: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, paymentMethod }));
    sync('/api/admin/payment-method', 'PUT', paymentMethod);
    showToast('Payment method details saved.');
    return paymentMethod;
  }, [sync, showToast]);

  const saveSettings = useCallback(async (patch) => {
    const next = patch.payoutSchedule
      ? { ...patch, payoutScheduleSetByAdmin: true } : patch;
    const result = isApiMode ? await adminFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }) : null;
    setDb(prev => ({ ...prev, settings: { ...prev.settings, ...next, ...result?.settings } }));
    window.dispatchEvent(new CustomEvent('jayva:settings-changed', { detail: { ...next, ...result?.settings } }));
    showToast('Settings saved.');
  }, [adminFetch, showToast]);

  const stats = useMemo(() => {
    const live = db.orders.filter((o) => o.status !== 'Cancelled');
    const byStatus = {};
    for (const o of db.orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;
    const salesLast14Days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(Date.now() - (13 - i) * day);
      const key = d.toISOString().slice(0, 10);
      return {
        date: key,
        label: d.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
        revenue: live.filter((o) => String(o.date).slice(0, 10) === key).reduce((n, o) => n + o.total, 0),
        orders: live.filter((o) => String(o.date).slice(0, 10) === key).length,
      };
    });
    const categoryPerformance = db.categories.map((c) => {
      const slugs = new Set(db.products.filter((p) => p.category === c.slug).map((p) => p.slug));
      return {
        slug: c.slug, name: c.name, products: slugs.size,
        revenue: live.reduce((n, o) => n + o.items.filter((i) => slugs.has(i.slug)).reduce((m, i) => m + i.price * i.qty, 0), 0),
      };
    }).sort((a, b) => b.revenue - a.revenue);
    const customers = db.customers.map((c) => {
      const mine = db.orders.filter((o) => (o.customer.email || '').toLowerCase() === (c.email || '').toLowerCase());
      return {
        ...c,
        ordersCount: mine.length,
        totalSpent: mine.filter((o) => o.status !== 'Cancelled').reduce((n, o) => n + o.total, 0),
      };
    });
    // Demo visitor history (clearly demo numbers) + is device ke asal
    // local page views. API mode mein server ke counts authoritative hain.
    const localVisits = load('jayva:visits:v1', []);
    const demoVisitorCount = (daysAgo) => 96 + ((29 - daysAgo) * 11) % 74 + (daysAgo === 0 ? 23 : 0);
    const visitorsLast14 = salesLast14Days.map((d, i) => {
      const daysAgo = 13 - i;
      const local = localVisits.filter((v) => String(v.at).slice(0, 10) === d.date).length;
      return { ...d, visitors: demoVisitorCount(daysAgo) + local };
    });
    let demoVisitorsTotal = 0;
    for (let daysAgo = 29; daysAgo >= 0; daysAgo -= 1) demoVisitorsTotal += demoVisitorCount(daysAgo);
    const shops = db.shops || [];
    const delivered = db.orders.filter((o) => o.status === 'Delivered');
    const commissionOf = (orders) => orders.reduce((n, o) => n
      + o.items.reduce((m, i) => m + commissionForItem(i), 0), 0);
    const payoutTotals = payoutSellers.reduce((acc, x) => ({
      available: acc.available + x.availableAmount,
      pending: acc.pending + x.pendingAmount,
    }), { available: 0, pending: 0 });
    // ALL shops by sales (not only top): every shop, highest sales first,
    // zero-sale shops included. Undelivered = orders received but not yet
    // delivered (not cancelled) — Admin can see and act on those shops.
    const shopSales = shops.map((shop) => {
      let sales = 0; let ordersCount = 0; let undeliveredOrders = 0; let undeliveredAmount = 0;
      for (const o of db.orders) {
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
        products: db.products.filter((p) => p.shopSlug === shop.slug).length,
        undeliveredOrders, undeliveredAmount,
      };
    }).sort((a, b) => b.sales - a.sales || a.name.localeCompare(b.name));
    const computed = {
      totalRevenue: live.reduce((n, o) => n + o.total, 0),
      totalSales: live.reduce((n, o) => n + o.total, 0),
      totalOrders: db.orders.length,
      totalProducts: db.products.length,
      totalCustomers: db.customers.filter((c) => c.role !== 'admin').length,
      buyerAccounts: db.customers.filter((c) => c.role === 'customer').length,
      sellerAccounts: new Set(shops.map((shop) => (shop.email || '').toLowerCase()).filter(Boolean)).size,
      totalShops: shops.length,
      shopsByStatus: {
        approved: shops.filter((shop) => shop.status === 'approved').length,
        pending: shops.filter((shop) => shop.status === 'pending').length,
        suspended: shops.filter((shop) => shop.status === 'suspended').length,
      },
      visitors: {
        today: visitorsLast14[13].visitors,
        last7Days: visitorsLast14.slice(7).reduce((n, d) => n + d.visitors, 0),
        total: demoVisitorsTotal + localVisits.length,
        last14Days: visitorsLast14.map(({ date, label, visitors }) => ({ date, label, visitors })),
        demo: true,
      },
      // Har shop ke visitors (demo numbers + local views); API mode mein
      // server ke shopVisitors authoritative hain.
      shopVisitors: Object.fromEntries(shops.map((shop) => [
        shop.slug,
        demoShopVisitors(shop.slug, localVisits, db.products.filter((p) => p.shopSlug === shop.slug)),
      ])),
      platformIncome: commissionOf(delivered),
      platformIncomePending: commissionOf(live.filter((o) => o.status !== 'Delivered')),
      pendingPayouts: payoutTotals.available + payoutTotals.pending,
      availablePayouts: payoutTotals.available,
      pendingOrders: byStatus.Pending || 0,
      lowStockProducts: db.products.filter((p) => !p.unlimited && p.stock > 0 && p.stock <= 5),
      soldOutProducts: db.products.filter((p) => !p.unlimited && p.stock <= 0),
      byStatus, salesLast14Days: visitorsLast14, categoryPerformance, customers,
      shopSales,
      shopsWithUndelivered: shopSales.filter((x) => x.undeliveredOrders > 0).length,
    };
    if (!apiStats?.stats) return computed;
    // API stats are authoritative in API mode; local lists still drive tables.
    return {
      ...computed,
      totalRevenue: apiStats.stats.totalRevenue,
      totalOrders: apiStats.stats.totalOrders,
      totalProducts: apiStats.stats.totalProducts,
      totalCustomers: apiStats.stats.totalCustomers,
      totalSales: apiStats.stats.totalSales ?? apiStats.stats.totalRevenue,
      buyerAccounts: apiStats.stats.buyerAccounts ?? computed.buyerAccounts,
      sellerAccounts: apiStats.stats.sellerAccounts ?? computed.sellerAccounts,
      totalShops: apiStats.stats.totalShops ?? computed.totalShops,
      shopsByStatus: apiStats.stats.shopsByStatus || computed.shopsByStatus,
      visitors: apiStats.stats.visitors || computed.visitors,
      shopVisitors: apiStats.stats.shopVisitors || computed.shopVisitors,
      platformIncome: apiStats.stats.platformIncome ?? computed.platformIncome,
      platformIncomePending: apiStats.stats.platformIncomePending ?? computed.platformIncomePending,
      pendingPayouts: apiStats.stats.pendingPayouts ?? computed.pendingPayouts,
      availablePayouts: apiStats.stats.availablePayouts ?? computed.availablePayouts,
      pendingOrders: apiStats.stats.pendingOrders,
      byStatus: apiStats.stats.byStatus || computed.byStatus,
      salesLast14Days: apiStats.salesLast14Days?.length ? apiStats.salesLast14Days : computed.salesLast14Days,
      categoryPerformance: apiStats.categoryPerformance?.length ? apiStats.categoryPerformance : computed.categoryPerformance,
      shopSales: apiStats.shopSales?.length ? apiStats.shopSales : computed.shopSales,
      shopsWithUndelivered: apiStats.stats.shopsWithUndelivered ?? computed.shopsWithUndelivered,
    };
  }, [db, apiStats, payoutSellers]);

  const value = {
    db, stats, session, authReady, source, toast, showToast,
    login, demoLogin, logout,
    saveProduct, deleteProduct, saveCategory, deleteCategory,
    updateOrder, saveSettings, savePaymentMethod, setShopStatus, deleteShop, payoutSellers, markSellerPaid,
    setCustomerRole, grantAdminByEmail, deleteCustomer,
    isDemoMode: !isSupabaseConfigured,
  };
  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}
