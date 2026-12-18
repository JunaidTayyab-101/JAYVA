import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { products as demoProducts, categories as demoCategories } from '../data/catalog.js';
import { demoShops, withShop } from '../data/shops.js';
import { planReorder, sizesFor, unitsInCart } from '../lib/cart.js';
export { sizesFor, unitsInCart } from '../lib/cart.js';
import { withPromo } from '../lib/promo.js';
import { apiFetch, isApiMode } from '../lib/api.js';
import { buildReturnRecord, loadReturns, saveReturns, seedBuyerOrders } from '../lib/orders.js';
import { observeAuthSession } from '../lib/auth-observer.js';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

const load = (key, fallback) => {
  try { const v = localStorage.getItem(`jayva:${key}`); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
};
const save = (key, value) => { try { localStorage.setItem(`jayva:${key}`, JSON.stringify(value)); } catch { /* ignore */ } };

export const FREE_DELIVERY_OVER = 5000;
export const DELIVERY_FEE = 250;
export const DEFAULT_SETTINGS = {
  storeName: 'JAYVA', tagline: 'Shop Smart. Live Better.',
  announcement: 'Free delivery across Pakistan on orders over Rs. 5,000',
  deliveryFee: DELIVERY_FEE, freeDeliveryOver: FREE_DELIVERY_OVER,
contactEmail: 'support@jayva.pk', contactPhone: '',
  minPromoPercent: 3, // platform minimum promoted percent, admin-editable
  payoutSchedule: 'weekly', // Admin decides: daily | 2days | weekly (default: one week)
};

// Demo-mode marketplace merge: seller-created/edited products join the
// storefront, suspended or vacation-mode shops disappear from it, and every
// product carries its shop so cards can show "Sold by ...".
function mergedDemoCatalog() {
  const sellerDb = load('sellerDb:v1', null);
  const adminDb = load('adminDb:v1', null);
  const shops = new Map(demoShops.map((s) => [s.slug, { ...s }]));
  for (const s of adminDb?.shops || []) shops.set(s.slug, { ...(shops.get(s.slug) || {}), ...s });
  if (sellerDb?.shop?.slug) shops.set(sellerDb.shop.slug, { ...(shops.get(sellerDb.shop.slug) || {}), ...sellerDb.shop });
  const hidden = new Set([...shops.values()].filter((s) => s.status !== 'approved' || s.vacationMode).map((s) => s.slug));
  const overrides = new Map((sellerDb?.products || []).map((p) => [p.slug, p]));
  const deleted = new Set(sellerDb?.deletedSlugs || []);
  const list = demoProducts.map((p) => withPromo(withShop(p)))
    .filter((p) => !deleted.has(p.slug))
    .map((p) => overrides.get(p.slug) || p);
  for (const p of sellerDb?.products || []) {
    if (!demoProducts.some((d) => d.slug === p.slug)) list.unshift(p);
  }
  return {
    shops: [...shops.values()],
    products: list.filter((p) => p.active !== false && !hidden.has(p.shopSlug)),
  };
}

export function StoreProvider({ children }) {
  const [shops, setShops] = useState(() => isApiMode ? [] : mergedDemoCatalog().shops);
  const [products, setProducts] = useState(() => isApiMode ? [] : mergedDemoCatalog().products);
  const [categories, setCategories] = useState(() => isApiMode ? [] : demoCategories);
  const [catalogSource, setCatalogSource] = useState(isApiMode ? 'loading' : 'demo');
  const [settings, setSettings] = useState(() => isApiMode
    ? DEFAULT_SETTINGS
    : { ...DEFAULT_SETTINGS, ...load('adminDb:v1', null)?.settings });
  const [cart, setCart] = useState(() => load('cart', {})); // { slug: qty }
  const [recent, setRecent] = useState(() => load('recent', []));
  const [rawOrders, setRawOrders] = useState(() => load('orders', []));
  const [returns, setReturns] = useState(() => loadReturns());
  const [deducted, setDeducted] = useState(() => load('deducted', {})); // session stock deduction
  const [user, setUser] = useState(() => isSupabaseConfigured ? null : load('user', null));
  // A sign-in, logout or slow API response must never replace another list.
  const listKey = user?.email ? 'wishlist:' + user.email.toLowerCase() : 'guestWishlist';
  const [lists, setLists] = useState(() => ({
    [listKey]: load(listKey, load('wishlist', []) || []),
  }));
  const wishlist = lists[listKey] ?? load(listKey, []);
  const setWishlist = useCallback(items => {
    save(listKey, items);
    setLists(prev => ({ ...prev, [listKey]: items }));
  }, [listKey]);
  // False only while the saved Supabase session is being restored on load,
  // so route guards wait instead of bouncing a signed-in buyer to /login.
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  // Demo buyer ko har status ke seed orders dikhte hain; asal orders
  // (rawOrders) hamesha seed par jeette hain, number se dedupe hota hai.
  const orders = useMemo(() => {
    if (isSupabaseConfigured) return rawOrders.filter(o => user?.email &&
      (o.buyerEmail || o.customer?.email || '').toLowerCase() === user.email.toLowerCase());
    if (isApiMode || user?.email !== 'buyer@jayva.pk') return rawOrders;
    const known = new Set(rawOrders.map((o) => o.orderNumber));
    return [...rawOrders, ...seedBuyerOrders().filter((o) => !known.has(o.orderNumber))]
      .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }, [rawOrders, user?.email]);

  const showToast = useCallback((message) => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // The configured API is authoritative, including a successful empty result.
  const refreshCatalog = useCallback(async () => {
    const [p, c, s] = await Promise.all([
      apiFetch('/api/products?limit=200'),
      apiFetch('/api/categories'),
      apiFetch('/api/settings').catch(() => null),
    ]);
    if (!Array.isArray(p.products) || !Array.isArray(c.categories)) throw new Error('Invalid catalog response.');
    setProducts(p.products.map((product) => p.source === 'demo' ? withPromo(withShop(product)) : product));
    setShops(p.shops ?? []);
    setCategories(c.categories);
    if (s?.settings) setSettings({ ...DEFAULT_SETTINGS, ...s.settings });
    // Server stock is authoritative in API mode: clear any local session
    // deduction so an API order is never deducted twice after a reload.
    setDeducted({});
    setCatalogSource(p.source === 'demo' ? 'demo' : 'api');
  }, []);

  const retryCatalog = useCallback(() => {
    setCatalogSource('loading');
    return refreshCatalog().catch(() => setCatalogSource('error'));
  }, [refreshCatalog]);

  useEffect(() => {
    if (!isApiMode) return undefined;
    const refresh = () => refreshCatalog().catch(() => {});
    window.addEventListener('jayva:shops-changed', refresh);
    return () => window.removeEventListener('jayva:shops-changed', refresh);
  }, [refreshCatalog]);

  useEffect(() => {
    if (isApiMode) retryCatalog();
  }, [retryCatalog]);

  useEffect(() => {
    const update = (event) => setSettings(previous => ({ ...previous, ...event.detail }));
    window.addEventListener('jayva:settings-changed', update);
    return () => window.removeEventListener('jayva:settings-changed', update);
  }, []);

  // Seller/admin changes on this device (new product, suspend, vacation mode)
  // refresh the demo storefront immediately.
  useEffect(() => {
    if (isApiMode) return undefined;
    const refresh = () => {
      const merged = mergedDemoCatalog();
      setShops(merged.shops);
      setProducts(merged.products);
    };
    window.addEventListener('jayva:shops-changed', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.removeEventListener('jayva:shops-changed', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);

  // Signed-in user's wishlist + orders from the API (Supabase session token
  // is forwarded by apiFetch; RLS keeps rows strictly their own).
  useEffect(() => {
    if (!isApiMode || !user?.email) return;
    let active = true;
    (async () => {
      try {
        const [w, o, r] = await Promise.all([
          isSupabaseConfigured ? apiFetch('/api/wishlist').catch(() => null) : null,
          apiFetch('/api/orders').catch(() => null),
          apiFetch('/api/returns').catch(() => null),
        ]);
        if (!active) return;
        if (Array.isArray(w?.wishlist)) setWishlist(w.wishlist);
        if (Array.isArray(o?.orders)) {
          setRawOrders((prev) => {
            const known = new Set(o.orders.map((x) => x.orderNumber));
            return [...o.orders, ...prev.filter((x) => !known.has(x.orderNumber)
              && (x.buyerEmail || x.customer?.email || '').toLowerCase() === user.email.toLowerCase())];
          });
        }
        if (Array.isArray(r?.returns)) setReturns(r.returns);
      } catch { /* local copies remain as fallback */ }
    })();
    return () => { active = false; };
  }, [user?.email]);

  // Supabase auth session (real mode): restored from localStorage on every
  // refresh/reopen and kept fresh by auto token refresh, so the buyer stays
  // signed in until Sign out. Demo mode keeps a local user (also persisted).
  useEffect(() => {
    if (!isSupabaseConfigured) return undefined;
    return observeAuthSession(supabase.auth, async (session, event, isCurrent) => {
      const account = session?.user;
      if (!account || event === 'PASSWORD_RECOVERY') {
        if (isCurrent()) { setUser(null); setAuthReady(true); }
        return;
      }
      const { data: profile, error } = await supabase.from('profiles').select('role,is_buyer,name').eq('id', account.id).maybeSingle();
      if (error) throw error;
      if (!isCurrent()) return;
      setUser((profile?.role === 'customer' || profile?.is_buyer)
        ? { id: account.id, email: account.email, name: profile.name || account.user_metadata?.name || account.email?.split('@')[0] || 'Buyer' }
        : null);
      setAuthReady(true);
    }, () => { setUser(null); setAuthReady(true); });
  }, []);

  useEffect(() => save('cart', cart), [cart]);
  useEffect(() => {
    if (load('wishlist', null) !== null) {
      save(listKey, wishlist);
      save('wishlist', null);
    }
  }, [listKey, wishlist]);
  useEffect(() => save('recent', recent), [recent]);
  useEffect(() => save('orders', rawOrders), [rawOrders]);
  useEffect(() => { saveReturns(returns); }, [returns]);
  useEffect(() => save('deducted', deducted), [deducted]);
  // Persist the signed-in buyer on this device (demo + cached profile);
  // cleared only on Sign out.
  useEffect(() => { save('user', user); }, [user]);

  const bySlug = useMemo(() => Object.fromEntries(products.map((p) => [p.slug, p])), [products]);
  const stockOf = useCallback(
    (p) => (p.unlimited ? Infinity : Math.max(0, (p.stock ?? 0) - (deducted[p.slug] || 0))),
    [deducted],
  );

  const addToCart = useCallback((product, qty = 1, size = '') => {
    const sizes = sizesFor(product);
    if (sizes.length && !sizes.includes(size)) { showToast('Please choose a size.'); return false; }
    const key = size ? product.slug + '|' + size : product.slug;
    const available = stockOf(product) - unitsInCart(cart, product.slug);
    if (qty < 1 || qty > available) { showToast('Not enough stock for this quantity.'); return false; }
    setCart(prev => ({ ...prev, [key]: (prev[key] || 0) + qty }));
    showToast('Added to cart.');
    return true;
  }, [stockOf, cart, showToast]);

  const reorder = useCallback((items) => {
    const result = planReorder(cart, items, bySlug, stockOf);
    if (result.added) setCart(result.cart);
    showToast(result.skipped
      ? result.added + ' lines added. ' + result.skipped + ' unavailable or missing a valid size.'
      : 'Order items added at current prices.');
    return result;
  }, [cart, bySlug, stockOf, showToast]);

  const setQty = useCallback((key, qty) => {
    const [slug] = key.split('|');
    const product = bySlug[slug];
    if (!product) return;
    const stock = stockOf(product) - unitsInCart(cart, slug, key);
    if (qty > stock && qty > cart[key]) { showToast('Maximum stock reached.'); return; }
    setCart(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[key]; else next[key] = qty;
      return next;
    });
  }, [cart, bySlug, stockOf, showToast]);

  const removeFromCart = useCallback((slug) => {
    setCart((prev) => { const next = { ...prev }; delete next[slug]; return next; });
  }, []);

  const toggleWishlist = useCallback((slug) => {
    const has = wishlist.includes(slug);
    setWishlist(has ? wishlist.filter((s) => s !== slug) : [slug, ...wishlist]);
    showToast(has ? 'Removed from wishlist.' : 'Saved to wishlist.');
    if (isApiMode && isSupabaseConfigured && user?.id) {
      const req = has
        ? apiFetch(`/api/wishlist/${encodeURIComponent(slug)}`, { method: 'DELETE' })
        : apiFetch('/api/wishlist', { method: 'POST', body: JSON.stringify({ slug }) });
      req.catch(() => showToast('Saved on this device. Wishlist sync failed.'));
    }
  }, [wishlist, user?.id, setWishlist, showToast]);

  const subscribeNewsletter = useCallback(async (email) => {
    const clean = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error('Please enter a valid email address.');
    if (isApiMode) {
      const r = await apiFetch('/api/newsletter', { method: 'POST', body: JSON.stringify({ email: clean }) });
      return r.message || 'Welcome to JAYVA — please check your inbox.';
    }
    const list = load('newsletter', []);
    if (!list.includes(clean)) save('newsletter', [...list, clean]);
    return 'Welcome to JAYVA — please check your inbox.';
  }, []);

  const markViewed = useCallback((slug) => {
    setRecent((prev) => [slug, ...prev.filter((s) => s !== slug)].slice(0, 8));
  }, []);

  const cartItems = useMemo(
    () => Object.entries(cart)
      .filter(([key]) => bySlug[key.split('|')[0]])
      .map(([key, qty]) => {
        const [slug, size = ''] = key.split('|');
        const product = bySlug[slug];
        return { key, product, size, qty, lineTotal: product.price * qty };
      }),
    [cart, bySlug],
  );
  const cartCount = cartItems.reduce((n, i) => n + i.qty, 0);
  const subtotal = cartItems.reduce((n, i) => n + i.lineTotal, 0);
  const delivery = cartItems.length === 0 || subtotal >= Number(settings.freeDeliveryOver ?? FREE_DELIVERY_OVER) ? 0 : Number(settings.deliveryFee ?? DELIVERY_FEE);
  const total = subtotal + delivery;


  const checkoutAttempt = useRef(null);
  const placeOrder = useCallback(async customer => {
    if (!user?.email || !isApiMode || !isSupabaseConfigured || catalogSource !== 'api')
      throw new Error('Checkout unavailable. Your cart has been saved.');
    if (!cartItems.length) throw new Error('Your cart is empty.');
    const items = cartItems.map(({ product, qty, size }) => {
      const sizes = sizesFor(product);
      if (sizes.length && !sizes.includes(size)) throw new Error('Remove the unsized item and choose a size on its product page.');
      if (unitsInCart(cart, product.slug) > stockOf(product)) throw new Error('Please reduce the quantity of ' + product.name);
      return { slug: product.slug, qty, size };
    });
    const payload = new TextEncoder().encode(JSON.stringify([user.email, customer, items]));
    const digest = await crypto.subtle.digest('SHA-256', payload);
    const signature = Array.from(new Uint8Array(digest)).join('.');
    const previous = checkoutAttempt.current ?? load('checkout-attempt', null);
    const requestId = previous?.signature === signature ? previous.requestId : crypto.randomUUID();
    checkoutAttempt.current = { signature, requestId };
    save('checkout-attempt', checkoutAttempt.current);
    const { order: saved } = await apiFetch('/api/orders', {
      method: 'POST',
      body: JSON.stringify({ customer, items, paymentMethod: 'cod', requestId }),
    });
    if (!saved?.orderNumber || saved.paymentStatus !== 'Pending' || !saved.items?.length)
      throw new Error('Order could not be confirmed. Check My Orders before retrying.');
    const order = { ...saved, customer, buyerEmail: user.email, date: new Date().toISOString() };
    setRawOrders(prev => [order, ...prev.filter(o => o.orderNumber !== order.orderNumber)]);
    checkoutAttempt.current = null;
    save('checkout-attempt', null);
    setCart({});
    refreshCatalog().catch(() => {});
    return order;
  }, [cart, cartItems, stockOf, refreshCatalog, user?.email, catalogSource]);

  const cancelOrder = useCallback(async (orderNumber, reason) => {
    const order = orders.find((o) => o.orderNumber === orderNumber);
    if (!order) throw new Error('Order not found.');
    if (order.status !== 'Pending') {
      throw new Error(`This order is already ${order.status} and can no longer be cancelled.`);
    }
    let updated = {
      ...order, status: 'Cancelled', cancelReason: reason, cancelledBy: 'buyer',
      cancelledAt: new Date().toISOString(), stockRestored: true,
      items: order.items.map((i) => ({ ...i, itemStatus: 'Cancelled' })),
    };
    if (isApiMode && user?.email) {
      const r = await apiFetch(`/api/orders/${encodeURIComponent(orderNumber)}/cancel`, {
        method: 'POST', body: JSON.stringify({ reason }),
      });
      if (r.order) updated = { ...order, ...r.order };
      refreshCatalog().catch(() => {});
    } else {
      // Session stock wapas (sirf jitna deduct hua tha).
      setDeducted((prev) => {
        const next = { ...prev };
        for (const item of order.items) {
          if (next[item.slug]) next[item.slug] = Math.max(0, next[item.slug] - item.qty);
        }
        return next;
      });
    }
    setRawOrders((prev) => {
      const known = prev.some((o) => o.orderNumber === orderNumber);
      return known
        ? prev.map((o) => (o.orderNumber === orderNumber ? updated : o))
        : [updated, ...prev];
    });
    showToast(`Order ${orderNumber} cancelled — stock restored.`);
    return updated;
  }, [orders, user?.email, refreshCatalog, showToast]);

  const requestReturn = useCallback(async (order, shopSlug, reason, note) => {
    if (order.status !== 'Delivered') throw new Error('A return request can only be made for a delivered order.');
    const open = returns.find((r) => r.orderNumber === order.orderNumber
      && r.shopSlug === shopSlug && ['Pending', 'Approved'].includes(r.status));
    if (open) throw new Error('A return request is already open for this order.');
    let record = buildReturnRecord(order, shopSlug, reason, note, user);
    if (isApiMode && user?.email) {
      const r = await apiFetch('/api/returns', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: order.orderNumber, shopSlug, reason, note }),
      });
      if (r.returnRequest) record = r.returnRequest;
    }
    setReturns((prev) => [record, ...prev]);
    showToast('Return request sent — the seller will review it.');
    return record;
  }, [returns, user, showToast]);

  const value = {
    products, categories, shops, catalogSource, retryCatalog, settings, bySlug, stockOf, subscribeNewsletter,
    cart, cartItems, cartCount, subtotal, delivery, total,
    addToCart, reorder, setQty, removeFromCart,
    wishlist, toggleWishlist, recent, markViewed,
    orders, placeOrder, cancelOrder, returns, requestReturn, user, setUser, authReady, toast, showToast,
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
