import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { sizesFor, unitsInCart, useStore } from '../context/StoreContext.jsx';
import { groupCartItems } from '../lib/cart.js';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { formatPKR, isApiMode } from '../lib/api.js';

export function OrderSummary() {
  const { settings, cartItems, subtotal, delivery, total } = useStore();
  const threshold = Number(settings.freeDeliveryOver ?? 5000);
  const away = threshold - subtotal;
  return (
    <div className="h-fit rounded-xl border border-emerald/10 bg-white p-4 shadow-card sm:p-5">
      <h2 className="font-display text-2xl font-semibold text-emerald">Order Summary</h2>
      <div className="mt-5 space-y-3 text-sm">
        <div className="flex justify-between"><span className="text-charcoal/65">Subtotal ({cartItems.reduce((n, i) => n + i.qty, 0)} items)</span><strong>{formatPKR(subtotal)}</strong></div>
        <div className="flex justify-between"><span className="text-charcoal/65">Delivery</span><strong>{delivery === 0 ? 'FREE' : formatPKR(delivery)}</strong></div>
        {cartItems.length > 0 && threshold > 0 && (
          <div className="space-y-1.5 rounded-lg bg-sage/60 p-3 text-xs text-emerald">
            <p>{away > 0 ? 'Add ' + formatPKR(away) + ' more for free delivery.' : 'This order qualifies for free delivery.'}</p>
            <progress className="block h-2 w-full accent-emerald" aria-label="Free delivery progress" max={threshold} value={Math.min(subtotal, threshold)} />
          </div>
        )}
        <div className="flex justify-between border-t border-charcoal/10 pt-3 text-base"><span className="font-semibold">Total</span><strong className="text-emerald">{formatPKR(total)}</strong></div>
      </div>
    </div>
  );
}

export function CartPage() {
  const { user, cart, cartItems, setQty, removeFromCart, stockOf, wishlist, toggleWishlist } = useStore();
  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-sage text-emerald"><ShoppingBag className="h-9 w-9" /></span>
        <h1 className="mt-6 font-display text-4xl font-semibold text-emerald">Your cart is empty</h1>
        <p className="mt-3 text-charcoal/65">Browse the marketplace and add something you love.</p>
        <Link to="/products" className="btn-primary mt-7">Start shopping <ArrowRight className="h-4 w-4" /></Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <h1 className="font-display text-3xl font-semibold text-emerald">Shopping Cart</h1>
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {groupCartItems(cartItems).map(group => (
            <section key={group.key} aria-label={group.name} className="space-y-2">
              <h2 className="text-sm font-semibold text-emerald">Sold by {group.name}</h2>
              {group.items.map(({ key, product, size, qty, lineTotal }) => {
            const stock = stockOf(product) - unitsInCart(cart, product.slug, key);
            return (
              <article key={key} className="flex gap-3 rounded-xl border border-emerald/10 bg-white p-3 shadow-card sm:gap-4">
                <Link to={`/product/${product.slug}`} className="shrink-0 overflow-hidden rounded-2xl bg-sage">
                  <img src={product.image} alt={product.name} className="h-14 w-14 object-cover sm:h-20 sm:w-20" onError={(e) => { e.currentTarget.src = `https://picsum.photos/seed/${product.slug}/400/300`; }} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-bronze">{product.brand}</p>
                  <Link to={`/product/${product.slug}`} className="mt-0.5 line-clamp-2 font-semibold leading-snug hover:text-emerald">{product.name}</Link>
                  {sizesFor(product).length > 0 && <p className="text-sm font-semibold">{size ? 'Size: ' + size : 'Remove and choose a size'}</p>}
                  <p className="mt-1 text-sm text-charcoal/70">{formatPKR(product.price)} each{stock <= 0 ? ' · unavailable' : stock <= 5 ? ` · only ${stock} available` : ''}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
                    <div className="flex items-center rounded-full border border-emerald/25">
                      <button disabled={qty <= 1} onClick={() => setQty(key, qty - 1)} className="grid h-11 w-11 disabled:opacity-40 place-items-center rounded-l-full text-emerald hover:bg-sage" aria-label="Decrease quantity"><Minus className="h-4 w-4" /></button>
                      <span className="w-8 text-center text-sm font-bold tabular-nums">{qty}</span>
                      <button onClick={() => setQty(key, qty + 1)} disabled={qty >= stock} className="grid h-11 w-11 place-items-center rounded-r-full text-emerald hover:bg-sage disabled:opacity-40" aria-label="Increase quantity"><Plus className="h-4 w-4" /></button>
                    </div>
                    <button onClick={() => removeFromCart(key)} className="flex min-h-11 items-center gap-1.5 text-sm font-medium text-rust hover:underline"><Trash2 className="h-4 w-4" /> Remove</button>
                    <button type="button" className="min-h-11 text-sm font-semibold text-emerald hover:underline" onClick={() => {
                      if (!wishlist.includes(product.slug)) toggleWishlist(product.slug);
                      removeFromCart(key);
                    }}>Move to wishlist</button>
                    <strong className="ml-auto text-emerald">{formatPKR(lineTotal)}</strong>
                  </div>
                </div>
              </article>
            );
              })}
            </section>
          ))}
        </div>
        <div className="lg:sticky lg:top-40">
          <OrderSummary />
          {!user && <p className="mt-3 text-sm text-charcoal/75">Sign in to place your order.</p>}
          <Link to="/checkout" className="btn-primary mt-4 w-full !py-3.5">Proceed to Checkout <ArrowRight className="h-4 w-4" /></Link>
          <Link to="/products" className="btn-ghost mt-3 w-full !py-3">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}

export function CheckoutPage() {
  const { cartItems, placeOrder, user, authReady, catalogSource } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: null, phone: '', address: '', city: '', notes: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const name = form.name ?? user?.name ?? '';
  const canOrder = isApiMode && isSupabaseConfigured && catalogSource === 'api';

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-semibold text-emerald">Nothing to check out</h1>
        <p className="mt-3 text-charcoal/65">Your cart is empty. Add a product first, then come back here.</p>
        <Link to="/products" className="btn-primary mt-7">Browse products</Link>
      </div>
    );
  }

  if (!authReady) return <p className="mx-auto max-w-lg px-5 py-12 text-center" role="status">Restoring your session…</p>;

  if (!user) return <div className="mx-auto max-w-lg px-5 py-16 text-center">
    <p>Sign in to place your cash on delivery order and track it in My Orders.</p>
    <Link className="btn-primary mt-5" to="/login?next=checkout">Sign in</Link>
  </div>;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (busy || !canOrder) return;
    if (!name.trim() || !form.phone.trim() || !form.address.trim() || !form.city.trim()) {
      setError('Please fill in your name, phone, address and city.');
      return;
    }
    setBusy(true);
    try {
      const order = await placeOrder({ ...form, name, email: user.email });
      navigate('/order-confirmation', { state: { order } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <h1 className="font-display text-4xl font-semibold text-emerald">Checkout</h1>
      <form onSubmit={submit} className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="rounded-xl border border-emerald/10 bg-white p-4 shadow-card sm:p-5">
            <h2 className="font-display text-2xl font-semibold text-emerald">Customer Information</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div><label className="label" htmlFor="co-name">Full name *</label><input id="co-name" name="name" autoComplete="name" className="input" required maxLength={120} value={name} onChange={set('name')} placeholder="Your name" /></div>
              <div><label className="label" htmlFor="co-phone">Phone / WhatsApp *</label><input id="co-phone" name="phone" type="tel" autoComplete="tel" required maxLength={40} className="input" value={form.phone} onChange={set('phone')} placeholder="03xx xxxxxxx" /></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="co-email">Email</label><input id="co-email" name="email" autoComplete="email" type="email" className="input" value={user.email} readOnly placeholder="you@example.com" /></div>
            </div>
          </section>
          <section className="rounded-xl border border-emerald/10 bg-white p-4 shadow-card sm:p-5">
            <h2 className="font-display text-2xl font-semibold text-emerald">Delivery Address</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label" htmlFor="co-address">Street address *</label><input id="co-address" name="address" autoComplete="street-address" required maxLength={400} className="input" value={form.address} onChange={set('address')} placeholder="House, street, area" /></div>
              <div><label className="label" htmlFor="co-city">City *</label><input id="co-city" name="city" autoComplete="address-level2" required maxLength={100} className="input" value={form.city} onChange={set('city')} placeholder="Lahore" /></div>
              <div><label className="label" htmlFor="co-notes">Order notes</label><input id="co-notes" maxLength={600} className="input" value={form.notes} onChange={set('notes')} placeholder="Optional" /></div>
            </div>
          </section>
          <section className="rounded-xl border border-emerald/10 bg-white p-4 shadow-card sm:p-5">
            <h2 className="font-display text-2xl font-semibold text-emerald">Cash on delivery</h2>
            <p className="mt-2">Pay the courier in cash when your order arrives.</p>
            {cartItems.map(({ key, product, size, qty }) =>
              <p className="mt-2 text-sm" key={key}>{product.name} {size} × {qty}</p>)}
          </section>
          {error && <p className="rounded-2xl bg-terracotta/10 px-5 py-4 text-sm font-medium text-terracotta" role="alert">{error}</p>}
        </div>
        <div className="lg:sticky lg:top-40">
          <OrderSummary />
          {!canOrder && <p className="mt-3 rounded-lg bg-sage p-3 text-sm text-emerald" role="status">Checkout is unavailable in this store configuration. Your cart stays saved.</p>}
          <button type="submit" disabled={busy || !canOrder} className="btn-brass mt-4 w-full min-w-0 whitespace-normal !px-4 !py-4 text-center !text-base leading-snug">
            {busy ? 'Placing order…' : 'Place order · Cash on delivery'}
          </button>
          <p className="mt-3 text-center text-xs text-charcoal/55">Payment is due on delivery.</p>
        </div>
      </form>
    </div>
  );
}

export function OrderConfirmationPage() {
  const { state } = useLocation();
  const order = state?.order;
  if (!order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-semibold text-emerald">No recent order</h1>
        <Link to="/products" className="btn-primary mt-7">Browse products</Link>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="rounded-[2rem] bg-white p-8 text-center shadow-card sm:p-12">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-sage text-emerald"><CheckCircle2 className="h-10 w-10" /></span>
        <h1 className="mt-6 font-display text-4xl font-semibold text-emerald">Order placed — thank you!</h1>
        <p className="mt-3 text-charcoal/65">Your order number is <strong className="text-emerald">{order.orderNumber}</strong>. Pay the courier in cash on delivery. Track progress in My Orders.</p>
        <div className="mx-auto mt-8 max-w-md space-y-3 text-left">
          {order.items.map((i) => (
            <div key={i.slug + (i.size || '')} className="flex items-center gap-3.5">
              <img src={i.image} alt="" className="h-14 w-14 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 text-sm font-semibold">{i.name}</p>
                <p className="text-xs text-charcoal/55">Qty {i.qty} · {formatPKR(i.price)} each</p>
              </div>
              <strong className="text-sm text-emerald">{formatPKR(i.price * i.qty)}</strong>
            </div>
          ))}
          <div className="space-y-1.5 border-t border-charcoal/10 pt-4 text-sm">
            <div className="flex justify-between"><span className="text-charcoal/60">Subtotal</span><span>{formatPKR(order.subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-charcoal/60">Delivery</span><span>{order.delivery === 0 ? 'FREE' : formatPKR(order.delivery)}</span></div>
            <div className="flex justify-between text-base font-bold"><span>Due on delivery</span><span className="text-emerald">{formatPKR(order.total)}</span></div>
          </div>
        </div>
        <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to="/account/orders" className="btn-primary">View My Orders</Link>
          <Link to="/products" className="btn-ghost">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}
