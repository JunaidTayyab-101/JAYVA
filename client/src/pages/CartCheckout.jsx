import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, CreditCard, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import { FREE_DELIVERY_OVER, useStore } from '../context/StoreContext.jsx';
import { formatPKR } from '../lib/api.js';

export function OrderSummary() {
  const { cartItems, subtotal, delivery, total } = useStore();
  const away = FREE_DELIVERY_OVER - subtotal;
  return (
    <div className="h-fit rounded-3xl bg-white p-6 shadow-card">
      <h2 className="font-display text-2xl font-semibold text-emerald">Order Summary</h2>
      <div className="mt-5 space-y-3 text-sm">
        <div className="flex justify-between"><span className="text-charcoal/65">Subtotal ({cartItems.reduce((n, i) => n + i.qty, 0)} items)</span><strong>{formatPKR(subtotal)}</strong></div>
        <div className="flex justify-between"><span className="text-charcoal/65">Delivery</span><strong>{delivery === 0 ? 'FREE' : formatPKR(delivery)}</strong></div>
        {away > 0 && cartItems.length > 0 && (
          <p className="rounded-xl bg-ivory px-3.5 py-2.5 text-xs text-charcoal/70">Add <strong className="text-emerald">{formatPKR(away)}</strong> more for free delivery.</p>
        )}
        <div className="flex justify-between border-t border-charcoal/10 pt-3 text-base"><span className="font-semibold">Total</span><strong className="text-emerald">{formatPKR(total)}</strong></div>
      </div>
    </div>
  );
}

export function CartPage() {
  const { cartItems, setQty, removeFromCart, stockOf } = useStore();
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
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl font-semibold text-emerald">Shopping Cart</h1>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {cartItems.map(({ product, qty, lineTotal }) => {
            const stock = stockOf(product);
            return (
              <article key={product.slug} className="flex gap-4 rounded-3xl bg-white p-4 shadow-card sm:gap-5 sm:p-5">
                <Link to={`/product/${product.slug}`} className="shrink-0 overflow-hidden rounded-2xl bg-sage">
                  <img src={product.image} alt={product.name} className="h-24 w-24 object-cover sm:h-28 sm:w-32" onError={(e) => { e.currentTarget.src = `https://picsum.photos/seed/${product.slug}/400/300`; }} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brass">{product.brand}</p>
                  <Link to={`/product/${product.slug}`} className="mt-0.5 line-clamp-2 font-semibold leading-snug hover:text-emerald">{product.name}</Link>
                  <p className="mt-1 text-sm text-charcoal/55">{formatPKR(product.price)} each{stock !== Infinity && stock <= 5 ? ` · only ${stock} in stock` : ''}</p>
                  <div className="mt-auto flex flex-wrap items-center gap-3 pt-3">
                    <div className="flex items-center rounded-full border border-emerald/25">
                      <button onClick={() => setQty(product.slug, qty - 1)} className="grid h-9 w-9 place-items-center rounded-l-full text-emerald hover:bg-sage" aria-label="Decrease quantity"><Minus className="h-4 w-4" /></button>
                      <span className="w-8 text-center text-sm font-bold tabular-nums">{qty}</span>
                      <button onClick={() => setQty(product.slug, qty + 1)} disabled={qty >= stock} className="grid h-9 w-9 place-items-center rounded-r-full text-emerald hover:bg-sage disabled:opacity-40" aria-label="Increase quantity"><Plus className="h-4 w-4" /></button>
                    </div>
                    <button onClick={() => removeFromCart(product.slug)} className="flex items-center gap-1.5 text-sm font-medium text-terracotta hover:underline"><Trash2 className="h-4 w-4" /> Remove</button>
                    <strong className="ml-auto text-emerald">{formatPKR(lineTotal)}</strong>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        <div>
          <OrderSummary />
          <Link to="/checkout" className="btn-primary mt-4 w-full !py-3.5">Proceed to Checkout <ArrowRight className="h-4 w-4" /></Link>
          <Link to="/products" className="btn-ghost mt-3 w-full !py-3">Continue shopping</Link>
        </div>
      </div>
    </div>
  );
}

export function CheckoutPage() {
  const { cartItems, placeOrder, user } = useStore();
  const [payForm, setPayForm] = useState({ cardNumber: '', expiry: '', cvc: '' });
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', phone: '', address: '', city: '', notes: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-semibold text-emerald">Nothing to check out</h1>
        <p className="mt-3 text-charcoal/65">Your cart is empty. Add a product first, then come back here.</p>
        <Link to="/products" className="btn-primary mt-7">Browse products</Link>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim() || !form.city.trim()) {
      setError('Please fill in your name, phone, address and city.');
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) { setError('Please enter a valid email address.'); return; }
    {
      if (payForm.cardNumber.replace(/\D/g, '').length < 15) { setError('Please enter a valid test card number.'); return; }
      if (!/^\d{2}\/\d{2}$/.test(payForm.expiry.trim())) { setError('Please enter the card expiry as MM/YY.'); return; }
      if (payForm.cvc.replace(/\D/g, '').length < 3) { setError('Please enter the 3-digit CVC on your card.'); return; }
    }
    setBusy(true);
    try {
      const order = await placeOrder(form, 'card');
      navigate('/order-confirmation', { state: { order } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-4xl font-semibold text-emerald">Checkout</h1>
      <form onSubmit={submit} className="mt-8 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="rounded-3xl bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-semibold text-emerald">Customer Information</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div><label className="label" htmlFor="co-name">Full name *</label><input id="co-name" name="name" autoComplete="name" className="input" value={form.name} onChange={set('name')} placeholder="Your name" /></div>
              <div><label className="label" htmlFor="co-phone">Phone / WhatsApp *</label><input id="co-phone" name="phone" autoComplete="tel" className="input" value={form.phone} onChange={set('phone')} placeholder="03xx xxxxxxx" /></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="co-email">Email</label><input id="co-email" name="email" autoComplete="email" type="email" className="input" value={form.email} onChange={set('email')} placeholder="you@example.com" /></div>
            </div>
          </section>
          <section className="rounded-3xl bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-semibold text-emerald">Delivery Address</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label" htmlFor="co-address">Street address *</label><input id="co-address" name="address" autoComplete="street-address" className="input" value={form.address} onChange={set('address')} placeholder="House, street, area" /></div>
              <div><label className="label" htmlFor="co-city">City *</label><input id="co-city" name="city" autoComplete="address-level2" className="input" value={form.city} onChange={set('city')} placeholder="Lahore" /></div>
              <div><label className="label" htmlFor="co-notes">Order notes</label><input id="co-notes" className="input" value={form.notes} onChange={set('notes')} placeholder="Optional" /></div>
            </div>
          </section>
          <section className="rounded-3xl bg-white p-6 shadow-card">
            <h2 className="font-display text-2xl font-semibold text-emerald">Card Payment</h2>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-charcoal/60"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald" /> Pay by debit or credit card. Card payment is the only payment method on JAYVA.</p>
            <p className="mt-4 rounded-2xl border border-brass/50 bg-brass/10 px-4 py-3 text-sm font-medium text-charcoal" role="note"><strong>Test mode:</strong> no real payment will be taken. Use test card details (for example 4242 4242 4242 4242) to place a test order.</p>
            <div className="mt-5 flex items-center gap-3.5 rounded-2xl border-2 border-emerald bg-sage/50 px-5 py-4">
              <CreditCard className="h-6 w-6 shrink-0 text-emerald" />
              <span className="min-w-0"><strong className="block">Card payment</strong><span className="text-sm text-charcoal/60">Debit / credit card</span></span>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><label className="label" htmlFor="pay-card">Card number *</label><input id="pay-card" name="cc-number" autoComplete="cc-number" inputMode="numeric" className="input" value={payForm.cardNumber} onChange={(e) => setPayForm({ ...payForm, cardNumber: e.target.value.replace(/[^\d ]/g, '').slice(0, 23) })} placeholder="4242 4242 4242 4242" /></div>
              <div><label className="label" htmlFor="pay-expiry">Expiry (MM/YY) *</label><input id="pay-expiry" name="cc-exp" autoComplete="cc-exp" inputMode="numeric" className="input" value={payForm.expiry} onChange={(e) => setPayForm({ ...payForm, expiry: e.target.value.slice(0, 5) })} placeholder="12/28" /></div>
              <div><label className="label" htmlFor="pay-cvc">CVC *</label><input id="pay-cvc" name="cc-csc" autoComplete="cc-csc" inputMode="numeric" className="input" value={payForm.cvc} onChange={(e) => setPayForm({ ...payForm, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) })} placeholder="123" /></div>
            </div>
            <p className="mt-4 rounded-xl bg-ivory px-3.5 py-2.5 text-xs text-charcoal/60">Test checkout only: your order will be placed without a real card charge and marked Paid (test).</p>
          </section>
          {error && <p className="rounded-2xl bg-terracotta/10 px-5 py-4 text-sm font-medium text-terracotta" role="alert">{error}</p>}
        </div>
        <div>
          <OrderSummary />
          <button type="submit" disabled={busy} className="btn-brass mt-4 w-full min-w-0 whitespace-normal !px-4 !py-4 text-center !text-base leading-snug">
            {busy ? 'Placing test order…' : 'Pay by Card & Place Order'}
          </button>
          <p className="mt-3 text-center text-xs text-charcoal/55">Card payment in test mode · no real charge · order marked Paid (test).</p>
        </div>
      </form>
    </div>
  );
}

export function OrderConfirmationPage() {
  const { state } = useLocation();
  const { orders } = useStore();
  const order = state?.order || orders[0];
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
        <p className="mt-3 text-charcoal/65">Your order number is <strong className="text-emerald">{order.orderNumber}</strong>. This was a test card payment — no real charge was made, and your order is marked <strong>Paid (test)</strong>. We will dispatch within 1–2 working days.</p>
        <div className="mx-auto mt-8 max-w-md space-y-3 text-left">
          {order.items.map((i) => (
            <div key={i.slug} className="flex items-center gap-3.5">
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
            <div className="flex justify-between text-base font-bold"><span>Total paid online</span><span className="text-emerald">{formatPKR(order.total)}</span></div>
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
