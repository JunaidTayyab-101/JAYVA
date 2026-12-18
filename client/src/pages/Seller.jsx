import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle, ArrowLeft, ArrowRight, BadgeCheck, Banknote, BarChart3, Boxes,
  CheckCircle2, ChevronRight, ClipboardList, Eye, Heart, LayoutDashboard, LogOut,
  MapPin, Menu, Package, Pencil, Percent, Plus, RotateCcw, Search, Settings as SettingsIcon,
  ImagePlus, RefreshCw, ShieldCheck, ShoppingBag, Star, Store, Timer, Trash2, TrendingUp, Truck, Users, X,
} from 'lucide-react';
import { SellerProvider, useSeller, signedInSellerShop } from '../seller/sellerStore.jsx';
import { useStore } from '../context/StoreContext.jsx';
import { categories as catalogCategories } from '../data/catalog.js';
import { Logo } from '../components/Layout.jsx';
import { ProductGrid, SectionHeading, Stars } from '../components/ProductCard.jsx';
import { formatPKR } from '../lib/api.js';
import { statusBadge } from './Admin.jsx';
import { stockLevel } from '../lib/cart.js';
import { rankCompare, promoOf } from '../lib/promo.js';
import { CANCEL_REASONS, STATUS_LABEL, formatDate } from '../lib/orders.js';

const NAV = [
  { to: '/seller', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/seller/products', label: 'Products', icon: Package },
  { to: '/seller/orders', label: 'Orders', icon: ClipboardList },
  { to: '/seller/returns', label: 'Returns', icon: RotateCcw },
  { to: '/seller/earnings', label: 'Earnings', icon: Banknote },
  { to: '/seller/settings', label: 'Shop Settings', icon: SettingsIcon },
];

export const SHOP_APPROVAL_MESSAGE = 'Your shop has been created. JAYVA Admin approval is pending. You can add listings once your shop is approved.';

function PageHead({ title, sub, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0 text-left">
        <h1 className="break-words font-display text-[26px] font-semibold leading-tight text-emerald sm:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 break-words text-sm text-charcoal/60">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, alert = false }) {
  return (
    <div className="min-w-0 rounded-3xl bg-white p-4 text-left shadow-card sm:p-5">
      <span className={`grid h-11 w-11 place-items-center rounded-2xl ${alert ? 'bg-terracotta/10 text-terracotta' : 'bg-sage text-emerald'}`}>
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-4 break-words font-display text-2xl font-semibold text-emerald sm:text-3xl">{value}</p>
      <p className="mt-1 text-sm font-semibold text-charcoal/70">{label}</p>
      {sub && <p className="mt-0.5 text-xs text-charcoal/50">{sub}</p>}
    </div>
  );
}

function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-ivory px-4 py-3 text-left">
      <span>
        <span className="block text-sm font-semibold text-charcoal">{label}</span>
        {hint && <span className="block text-xs text-charcoal/50">{hint}</span>}
      </span>
      <button
        type="button" role="switch" aria-checked={checked} aria-label={label}
        onClick={(e) => { e.preventDefault(); onChange(!checked); }}
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? 'bg-emerald' : 'bg-charcoal/20'}`}
      >
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-6' : 'left-1'}`} />
      </button>
    </label>
  );
}

function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center sm:items-center sm:p-4">
      <button aria-label="Close" className="drawer-backdrop absolute inset-0 bg-emerald-deep/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] bg-white shadow-lift sm:rounded-[2rem] ${wide ? 'max-w-3xl' : 'max-w-xl'}`}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-emerald/10 bg-white px-6 py-4">
          <h2 className="font-display text-2xl font-semibold text-emerald">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-full text-emerald hover:bg-sage"><X className="h-5 w-5" /></button>
        </div>
        <div className="px-6 py-6">{children}</div>
      </div>
    </div>
  );
}

function SellerToast() {
  const { toast } = useSeller();
  if (!toast) return null;
  return (
    <div className="fixed bottom-6 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 rounded-2xl bg-emerald px-5 py-3.5 text-center text-sm font-medium text-ivory shadow-lift" role="status">
      {toast}
    </div>
  );
}

/* ================= Sell on JAYVA — premium landing ================= */

export function SellLandingPage() {
  // Shop already exists: never show the landing again, go straight to the dashboard.
  if (signedInSellerShop()) return <Navigate to="/seller" replace />;
  const benefits = [
    { icon: Users, title: 'Customers across Pakistan', text: 'Your products appear in JAYVA search, categories and deals — in front of shoppers in every major city, from day one.' },
    { icon: Banknote, title: 'Cash on delivery', text: 'Buyers pay the courier in cash when the order arrives.' },
    { icon: BarChart3, title: 'A dashboard that feels premium', text: 'Sales, orders, stock alerts, earnings and payouts — one beautiful workspace, on mobile and desktop.' },
    { icon: ShieldCheck, title: 'Trust that sells', text: 'Verified shop badges, real ratings and JAYVA buyer protection make customers confident to order from your shop.' },
    { icon: Truck, title: 'You dispatch, we bring orders', text: 'No website to build, no ads to run. List your products, keep stock accurate, dispatch on time — orders come to you.' },
    { icon: TrendingUp, title: 'Grow with real data', text: 'See your top products, daily sales and pending earnings at a glance, and restock before you run out.' },
  ];
  const steps = [
    { n: '01', title: 'Open your shop', text: 'Register in two minutes with your shop name, city and category. Your shop page is created instantly.' },
    { n: '02', title: 'List your products', text: 'Add photos, prices and stock for each product in your shop.' },
    { n: '03', title: 'Receive orders & get paid', text: 'Orders arrive in your seller dashboard. Dispatch on time, and your earnings are paid out after delivery.' },
  ];
  const rules = [
    { icon: BadgeCheck, title: 'Sell original products only', text: 'List genuine items exactly as described — photos, brand and condition must match what the buyer receives.' },
    { icon: Boxes, title: 'Keep stock accurate', text: 'Your listed stock is a promise. JAYVA never allows orders beyond your stock, so keep quantities updated.' },
    { icon: Timer, title: 'Dispatch on time', text: 'Confirm and dispatch orders within 1–2 working days. Late dispatch lowers your shop rating.' },
    { icon: ShieldCheck, title: 'Honest pricing', text: 'No fake discounts, no hidden charges. The price on your product card is the price the buyer pays.' },
    { icon: RotateCcw, title: 'Respect returns', text: 'Honour the return terms shown on your products. Smooth returns build your rating and repeat buyers.' },
    { icon: AlertTriangle, title: 'Fraud means suspension', text: 'Fake products, fake orders or cheating buyers will suspend your shop and hold payouts. JAYVA Admin enforces this strictly.' },
  ];
  const faqs = [
    ['How much does it cost to open a shop?', 'Opening a shop is free — no monthly fee and no upfront listing fee.'],
    ['How do I get paid?', 'Your earnings are paid into your account on the platform payout schedule: daily, after 2 days, or weekly (default — one week after delivery) — according to the schedule set by the Admin.'],
    ['Can I also buy on JAYVA?', 'Yes. Create a buyer account with the same email and the same password — your buyer and seller accounts stay separate, but one sign-in opens both, so you can switch without logging in again.'],
    ['Who controls my shop?', 'You do. You add products, set prices and stock, and manage your orders. JAYVA Admin only approves shops and suspends shops that break platform rules.'],
    ['What if another seller copies my products?', 'Every seller can only access their own shop, products, orders and earnings. Your data is never visible to another seller.'],
  ];
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div>
      {/* Hero — big left-aligned, emerald/brass */}
      <section className="relative overflow-hidden bg-emerald text-ivory">
        <span aria-hidden="true" className="absolute -right-24 -top-32 h-96 w-96 rounded-full border-[40px] border-brass/15" />
        <span aria-hidden="true" className="absolute -bottom-40 left-1/3 h-80 w-80 rounded-full bg-emerald-soft/60" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:py-24">
          <div className="text-left">
            <p className="inline-flex items-center gap-2 rounded-full border border-brass/50 px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-brass">
              <Store className="h-4 w-4" /> Sell on JAYVA
            </p>
            <h1 className="mt-6 font-display text-4xl font-semibold leading-[1.05] sm:text-6xl">
              Your shop.<br />Pakistan&rsquo;s marketplace.<br /><span className="text-brass">Your growth.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ivory/75">
              Open your own shop on JAYVA and sell to customers across Pakistan — with cash on delivery,
              a premium seller dashboard and payouts you can track rupee by rupee.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/seller/register" className="btn-brass !px-8 !py-3.5 !text-base">
                Open your shop <ArrowRight className="h-5 w-5" />
              </Link>
              <Link to="/seller/login" className="inline-flex items-center justify-center gap-2 rounded-full border border-ivory/35 px-8 py-3.5 text-base font-semibold text-ivory transition hover:border-brass hover:text-brass">
                Seller sign in
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-8 gap-y-3 text-sm text-ivory/70">
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brass" /> Free to open</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brass" /> No upfront fee</span>
              <span className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brass" /> Cash on delivery</span>
            </div>
          </div>
          <div className="relative">
            <img
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80"
              alt="A premium shopfront"
              className="aspect-[4/3] w-full rounded-[2rem] object-cover shadow-lift"
              onError={(e) => { e.currentTarget.src = 'https://picsum.photos/seed/jayva-sell/1200/900'; }}
            />
          </div>
        </div>
      </section>


      {/* Benefits */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionHeading eyebrow="Why JAYVA" title="Built to make sellers look great" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {benefits.map((b) => (
            <article key={b.title} className="flex h-full flex-col rounded-3xl bg-white p-7 text-left shadow-card transition hover:-translate-y-1 hover:shadow-lift">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sage text-emerald"><b.icon className="h-6 w-6" /></span>
              <h3 className="mt-5 font-display text-2xl font-semibold text-emerald">{b.title}</h3>
              <p className="mt-2 leading-relaxed text-charcoal/65">{b.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-sage/60">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <div className="text-left">
            <SectionHeading eyebrow="How it works" title="Selling in three steps" />
            <ol className="space-y-6">
              {steps.map((s) => (
                <li key={s.n} className="flex gap-5">
                  <span className="font-display text-4xl font-semibold text-brass">{s.n}</span>
                  <span>
                    <span className="block font-display text-2xl font-semibold text-emerald">{s.title}</span>
                    <span className="mt-1 block max-w-lg leading-relaxed text-charcoal/65">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Platform rules */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionHeading eyebrow="Platform rules" title="The JAYVA seller promise" />
        <p className="-mt-3 mb-8 max-w-2xl text-left leading-relaxed text-charcoal/65">
          You run your own shop — JAYVA gives you the platform, the customers and the trust.
          In return, every seller follows these rules. They protect buyers, and they protect honest sellers too.
        </p>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {rules.map((r) => (
            <article key={r.title} className="flex h-full flex-col rounded-3xl border border-emerald/10 bg-white p-7 text-left shadow-card">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-ivory text-emerald"><r.icon className="h-5 w-5" /></span>
              <h3 className="mt-4 text-lg font-bold text-emerald">{r.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-charcoal/65">{r.text}</p>
            </article>
          ))}
        </div>
        <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-3xl bg-emerald px-8 py-7 text-left text-ivory sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-2xl font-semibold">Roles are strict on JAYVA.</p>
            <p className="mt-1 max-w-xl text-sm text-ivory/70">
              Buyers only buy. Sellers manage only their own shop, products, orders and earnings — never another seller&rsquo;s.
              JAYVA Admin approves shops and suspends rule-breakers.
            </p>
          </div>
          <Link to="/seller/register" className="btn-brass shrink-0">I agree — open my shop</Link>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-4 pb-20 sm:px-6">
        <SectionHeading eyebrow="Questions" title="Seller FAQs" />
        <div className="space-y-3">
          {faqs.map(([q, a], i) => (
            <div key={q} className="overflow-hidden rounded-3xl bg-white text-left shadow-card">
              <button
                onClick={() => setOpenFaq(openFaq === i ? -1 : i)}
                className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left font-semibold text-emerald"
                aria-expanded={openFaq === i}
              >
                {q}
                <ChevronRight className={`h-5 w-5 shrink-0 text-brass transition ${openFaq === i ? 'rotate-90' : ''}`} />
              </button>
              {openFaq === i && <p className="px-6 pb-6 leading-relaxed text-charcoal/65">{a}</p>}
            </div>
          ))}
        </div>
        <div className="mt-12 rounded-[2rem] bg-emerald px-8 py-12 text-center text-ivory">
          <h2 className="font-display text-4xl font-semibold">Ready to sell on JAYVA?</h2>
          <p className="mx-auto mt-3 max-w-lg text-ivory/70">Open your shop in two minutes and put your products in front of Pakistan.</p>
          <Link to="/seller/register" className="btn-brass mt-7 !px-8 !py-3.5">Open your shop <ArrowRight className="h-5 w-5" /></Link>
        </div>
      </section>
    </div>
  );
}

/* ================= Register / Login ================= */

function SellerAuthShell({ eyebrow, title, subtitle, children, footer }) {
  return (
    <main className="mx-auto max-w-[30rem] px-4 py-6 text-left sm:py-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Logo />
        <Link to="/join" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg text-sm font-semibold text-emerald hover:underline">
          <ArrowLeft className="h-4 w-4" /> Account options
        </Link>
      </div>
      <div className="rounded-2xl border border-emerald/15 bg-white p-5 shadow-card sm:p-6">
        <p className="mb-1 text-sm font-semibold text-bronze">{eyebrow}</p>
        <h1 className="font-display text-3xl font-semibold leading-tight text-emerald">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-charcoal/75">{subtitle}</p>
        {children}
        <div className="mt-5 border-t border-emerald/10 pt-4 text-sm text-charcoal/75">{footer}</div>
      </div>
    </main>
  );
}

export function SellerRegisterPage() {
  return <SellerProvider><SellerRegisterInner /></SellerProvider>;
}

function SellerRegisterInner() {
  const { register, session } = useSeller();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    shopName: '', ownerName: '', email: '', phone: '', city: '',
    category: 'electronics', customCategory: '', description: '', password: '', agree: false,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to="/seller" replace />;
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.shopName.trim().length < 3) return setError('Shop name must be at least 3 characters.');
    if (form.ownerName.trim().length < 3) return setError('Please enter the shop owner name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return setError('Please enter a valid email address.');
    if (form.phone.replace(/\D/g, '').length < 10) return setError('Please enter a valid mobile number.');
    if (!String(form.city || '').trim()) return setError('Please enter your city.');
    if (form.category === 'other' && String(form.customCategory || '').trim().length < 2) return setError('Please write your category name.');
    if (String(form.description || '').trim().length < 20) return setError('Tell buyers about your shop in at least 20 characters.');
    if (form.password.length < 6) return setError('Password must be at least 6 characters.');
    if (!form.agree) return setError('Please agree to the JAYVA platform rules to open your shop.');
    setBusy(true); setError('');
    try {
      await register(form);
      navigate('/seller');
    } catch (err) {
      setError(err.message);
    } finally { setBusy(false); }
  };

  return (
    <SellerAuthShell
      eyebrow="Open your shop"
      title="Create your seller shop"
      subtitle="Create your shop using your JAYVA account. After it is created, JAYVA Admin reviews it before buyers can see it."
      footer={<>Already selling? <Link to="/seller/login" className="font-semibold text-emerald hover:underline">Seller sign in</Link><span className="mt-2 block">Shopping instead? <Link to="/register" className="font-semibold text-emerald hover:underline">Create a buyer account</Link> · <Link to="/join" className="font-semibold text-emerald hover:underline">Choose account type</Link></span></>}
    >
      <form onSubmit={submit} className="mt-7 space-y-4 text-left" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="reg-shop">Shop name *</label>
            <input id="reg-shop" name="shop" autoComplete="organization" value={form.shopName} onChange={set('shopName')} className="input" placeholder="e.g. Ahmed Electronics" />
          </div>
          <div>
            <label className="label" htmlFor="reg-owner">Owner name *</label>
            <input id="reg-owner" value={form.ownerName} onChange={set('ownerName')} className="input" placeholder="Your full name" autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="reg-email">Email *</label>
            <input id="reg-email" type="email" value={form.email} onChange={set('email')} className="input" placeholder="you@example.com" autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="reg-phone">Mobile / WhatsApp *</label>
            <input id="reg-phone" value={form.phone} onChange={set('phone')} className="input" placeholder="03xx-xxxxxxx" autoComplete="tel" />
          </div>
          <div>
            <label className="label" htmlFor="reg-city">City *</label>
            <input id="reg-city" name="city" autoComplete="address-level2" value={form.city} onChange={set('city')} className="input" placeholder="Lahore" />
          </div>
          <div>
            <label className="label" htmlFor="reg-category">Main category *</label>
            <select id="reg-category" value={form.category} onChange={set('category')} className="input">
              {catalogCategories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
          {form.category === 'other' && (
            <div>
              <label className="label" htmlFor="reg-custom-category">Your category name *</label>
              <input id="reg-custom-category" value={form.customCategory} onChange={set('customCategory')} className="input" placeholder="e.g. Pet Supplies" />
            </div>
          )}
        </div>
        <div>
          <label className="label" htmlFor="reg-desc">About your shop *</label>
          <textarea id="reg-desc" rows="3" value={form.description} onChange={set('description')} className="input" placeholder="What do you sell, and why should buyers trust your shop?" />
        </div>
        <div>
          <label className="label" htmlFor="reg-password">Password *</label>
          <input id="reg-password" type="password" value={form.password} onChange={set('password')} className="input" placeholder="At least 6 characters" autoComplete="new-password" />
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-ivory px-4 py-3.5 text-sm text-charcoal/75">
          <input type="checkbox" checked={form.agree} onChange={set('agree')} className="mt-0.5 h-4 w-4 accent-emerald" />
          <span>
            I agree to the <Link to="/sell" className="font-semibold text-emerald hover:underline">JAYVA platform rules</Link> — original products,
            accurate stock, on-time dispatch, and I understand fraud or wrong products will suspend my shop.
          </span>
        </label>
        {error && <p className="rounded-xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta" role="alert">{error}</p>}
        <button disabled={busy} className="btn-primary w-full !py-3.5">
          {busy ? 'Opening your shop…' : 'Open my shop'}
        </button>
        <p className="text-center text-xs text-charcoal/50">
          Buyer and seller accounts stay separate, but you may use the same email for both — with the same password, one sign-in opens both. Your shop data is visible only to you and JAYVA Admin, never to other sellers.
        </p>
      </form>
    </SellerAuthShell>
  );
}

export function SellerLoginPage() {
  return <SellerProvider><SellerLoginInner /></SellerProvider>;
}

function SellerLoginInner() {
  const { login, demoLogin, session, isDemoMode } = useSeller();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  if (session) return <Navigate to="/seller" replace />;

  const submit = async (fn) => {
    setBusy(true); setError('');
    try { await fn(); navigate('/seller'); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <SellerAuthShell
      eyebrow="Seller centre"
      title="Seller Sign In"
      subtitle="Sign in to manage your shop, products, orders and earnings."
      footer={<>No shop yet? <Link to="/seller/register" className="font-semibold text-emerald hover:underline">Open your shop</Link><span className="mt-2 block">New to JAYVA? <Link to="/join" className="font-semibold text-emerald hover:underline">Choose account type — Buyer or Seller</Link></span></>}
    >
      <form
        className="mt-7 space-y-4 text-left"
        onSubmit={(e) => { e.preventDefault(); submit(() => login(email.trim(), password)); }}
      >
        <div>
          <label className="label" htmlFor="seller-email">Seller email</label>
          <input id="seller-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="seller@jayva.pk" autoComplete="email" />
        </div>
        <div>
          <label className="label" htmlFor="seller-password">Password</label>
          <div className="relative"><input id="seller-password" type={showPassword ? 'text' : 'password'} required value={password} onChange={(e) => setPassword(e.target.value)} className="input !pr-16" autoComplete="current-password" />
            <button type="button" aria-controls="seller-password" className="absolute inset-y-0 right-0 rounded-r-xl px-3 text-sm font-semibold text-emerald" onClick={() => setShowPassword((value) => !value)}>{showPassword ? 'Hide' : 'Show'}</button>
          </div>
          <Link to="/forgot-password?role=seller" className="mt-2 inline-block text-sm font-semibold text-emerald hover:underline">Forgot password?</Link>
        </div>
        {error && <p className="rounded-xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-rust" role="alert">{error}</p>}
        <button disabled={busy} className="btn-primary w-full !py-3.5">{busy ? 'Signing in…' : 'Sign in to Seller Centre'}</button>
      </form>
      {isDemoMode && (
        <div className="mt-6 rounded-2xl border border-dashed border-brass/70 bg-ivory p-4 text-left">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald">Demo mode</p>
          <p className="mt-1 text-sm text-charcoal/65">
            Supabase is not connected yet, so this is a clearly-marked demo seller (TechBazaar PK).
            Demo login: <strong>seller@jayva.pk</strong> / <strong>seller123</strong>, or one tap:
          </p>
          <button disabled={busy} onClick={() => submit(demoLogin)} className="btn-brass mt-3 w-full">Enter Demo Seller</button>
        </div>
      )}
      <p className="mt-5 text-center text-sm text-charcoal/60">
        Shopping instead? <Link to="/login" className="font-semibold text-emerald hover:underline">Sign In</Link> (separate account)
      </p>
    </SellerAuthShell>
  );
}

/* ================= Seller layout ================= */

function SellerSidebarContent({ onClose }) {
  const { shop, session, logout, stats, returns } = useSeller();
  const navigate = useNavigate();
  return (
    <div className="flex h-full min-w-0 flex-col overflow-hidden bg-emerald text-ivory">
      <div className="border-b border-ivory/10 px-5 py-6 text-left">
        <Logo light big />
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-ivory/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brass">
          <Store className="h-3.5 w-3.5" /> Seller Centre
        </p>
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-ivory/10 px-3.5 py-3 ring-1 ring-ivory/15">
          {shop.logo
            ? <img src={shop.logo} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" />
            : <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brass font-display text-lg font-bold text-emerald-deep">{(shop.name || 'S').charAt(0).toUpperCase()}</span>}
          <span className="min-w-0 flex-1">
            <span className="flex min-w-0 items-center gap-1.5 font-semibold">
              <span className="min-w-0 truncate">{shop.name}</span>
              {shop.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-brass" aria-label="Verified shop" />}
            </span>
            <span className="block truncate text-xs text-ivory/60">{shop.city} · {shop.status === 'approved' ? 'Approved' : shop.status}</span>
          </span>
        </div>
      </div>
      <nav className="sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 py-5" aria-label="Seller">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClose}
            className={({ isActive }) => `relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition ${isActive ? 'bg-ivory/10 font-semibold text-ivory' : 'text-ivory/65 hover:bg-ivory/5 hover:text-ivory'}`}
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute left-0 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full bg-brass" />}
                <item.icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-brass' : ''}`} />
                <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
                {item.label === 'Orders' && stats.pendingOrders > 0 && (
                  <span className="count-badge whitespace-nowrap rounded-full bg-terracotta px-2 py-0.5 text-[11px] font-bold text-white">{stats.pendingOrders}</span>
                )}
                {item.label === 'Returns' && returns.filter((r) => r.status === 'Pending').length > 0 && (
                  <span className="count-badge whitespace-nowrap rounded-full bg-terracotta px-2 py-0.5 text-[11px] font-bold text-white">{returns.filter((r) => r.status === 'Pending').length}</span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-ivory/10 p-4">
        <div className="flex items-center gap-3 px-1 text-left">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brass font-display text-lg font-bold text-emerald-deep">
            {(session?.name || 'S').charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{session?.name || shop.ownerName}</span>
            <span className="block truncate text-xs text-ivory/55">{session?.email}</span>
          </span>
        </div>
        {(() => {
          // Linked session: same email also has a buyer account — switch to
          // My Account with no second sign-in.
          try {
            const buyer = JSON.parse(localStorage.getItem('jayva:user') || 'null');
            if (buyer?.email && String(buyer.email).toLowerCase() === String(session?.email || '').toLowerCase()) {
              return (
                <Link to="/account" onClick={onClose} className="mt-4 flex items-center justify-center gap-1.5 rounded-full border border-ivory/25 px-3 py-2.5 text-xs font-semibold transition hover:border-brass hover:text-brass">
                  <ShoppingBag className="h-4 w-4" /> My Account (Buyer)
                </Link>
              );
            }
          } catch { /* ignore */ }
          return null;
        })()}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link to={`/shop/${shop.slug}`} onClick={onClose} className="inline-flex items-center justify-center gap-1.5 rounded-full border border-ivory/25 px-3 py-2.5 text-xs font-semibold transition hover:border-brass hover:text-brass">
            <Eye className="h-4 w-4" /> View Shop
          </Link>
          <button
            onClick={async () => { await logout(); navigate('/seller/login'); }}
            className="inline-flex items-center justify-center gap-1.5 rounded-full bg-ivory px-3 py-2.5 text-xs font-bold text-emerald transition hover:bg-brass hover:text-emerald-deep"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </div>
    </div>
  );
}

export function SellerLayout() {
  return <SellerProvider><SellerShell /></SellerProvider>;
}

function SellerShell() {
  const { session, authReady, shop, source } = useSeller();
  const [drawer, setDrawer] = useState(false);
  const location = useLocation();
  // Strict role gate: no shop, no seller dashboard. Wait for the saved
  // session to restore first so a signed-in seller is never bounced.
  if (!authReady) return <div className="grid min-h-screen place-items-center bg-ivory text-sm font-medium text-charcoal/60">Restoring your session…</div>;
  if (!session || !shop?.slug) return <Navigate to="/seller/login" replace />;
  const title = NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))?.label || 'Seller Centre';

  return (
    <div className="min-h-screen bg-ivory lg:grid lg:grid-cols-[280px_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block"><SellerSidebarContent /></aside>
      {drawer && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button aria-label="Close seller menu" className="drawer-backdrop absolute inset-0 bg-emerald-deep/60 backdrop-blur-sm" onClick={() => setDrawer(false)} />
          <aside className="drawer-slide absolute inset-y-0 left-0 w-[88%] max-w-[320px] overflow-hidden shadow-lift">
            <button aria-label="Close" onClick={() => setDrawer(false)} className="absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-ivory/10 text-ivory"><X className="h-5 w-5" /></button>
            <SellerSidebarContent onClose={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <div className="min-w-0">
        <header className="sticky top-0 z-40 border-b border-emerald/10 bg-ivory/95 backdrop-blur">
          <div className="flex items-center gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-emerald hover:bg-sage lg:hidden" onClick={() => setDrawer(true)} aria-label="Open seller menu">
              <Menu className="h-6 w-6" />
            </button>
            <div className="min-w-0 text-left lg:hidden"><Logo /></div>
            <p className="hidden font-display text-xl font-semibold text-emerald lg:block">{title}</p>
            <span className={`ml-auto shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider ${source === 'api' ? 'bg-sage text-emerald' : 'bg-brass/20 text-emerald'}`}>
              {source === 'api' ? 'Live API' : 'Demo data'}
            </span>
            {shop.status === 'approved' && <Link to={`/shop/${shop.slug}`} className="btn-ghost hidden !px-4 !py-2 sm:inline-flex"><Eye className="h-4 w-4" /> View shop</Link>}
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          {shop.status === 'pending' && (
            <section className="mb-5 flex items-start gap-3 rounded-xl border border-emerald/15 bg-sage px-4 py-4 text-left text-emerald" role="status">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-semibold">Shop created · Approval pending</h2>
                <p className="mt-1 text-sm">{shop.name} is registered. JAYVA Admin needs to approve it before you can add listings and buyers can see your shop.</p>
              </div>
            </section>
          )}
          {shop.status === 'suspended' && (
            <p className="mb-6 flex items-start gap-3 rounded-3xl bg-terracotta/10 px-6 py-4 text-left text-sm font-medium text-terracotta" role="alert">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              Your shop is suspended by JAYVA Admin and your products are hidden from the marketplace. Contact support@jayva.pk to resolve this.
            </p>
          )}
          {shop.vacationMode && shop.status === 'approved' && (
            <p className="mb-6 flex items-start gap-3 rounded-3xl bg-sage px-6 py-4 text-left text-sm font-medium text-emerald" role="status">
              <Timer className="mt-0.5 h-5 w-5 shrink-0" />
              Vacation mode is on — your products are hidden from buyers until you switch it off in Shop Settings.
            </p>
          )}
          <Outlet />
        </main>
      </div>
      <SellerToast />
    </div>
  );
}

/* ================= Seller dashboard ================= */

export function SellerDashboardPage() {
  const { shop, stats, earnings, myOrders } = useSeller();
  const maxRevenue = Math.max(1, ...stats.salesLast14Days.map((d) => d.revenue));
  const health = [
    { label: 'Shop approved', ok: shop.status === 'approved', hint: shop.status === 'approved' ? 'Live on the marketplace' : `Status: ${shop.status}` },
    { label: 'Verified seller', ok: Boolean(shop.verified), hint: shop.verified ? 'Badge shown to buyers' : 'Verification pending' },
    { label: 'Stock healthy', ok: stats.soldOut.length === 0, hint: stats.soldOut.length ? `${stats.soldOut.length} sold out` : 'Nothing sold out' },
    { label: 'Orders up to date', ok: stats.pendingOrders === 0, hint: stats.pendingOrders ? `${stats.pendingOrders} waiting for dispatch` : 'No pending orders' },
  ];
  const healthScore = Math.round((health.filter((h) => h.ok).length / health.length) * 100);

  return (
    <div className="space-y-8">
      <PageHead
        title={`Welcome, ${(shop.ownerName || shop.name).split(' ')[0]}`}
        sub={`${shop.name} · ${shop.city} — your shop at a glance.`}
        action={<Link to="/seller/products?new=1" className="btn-brass !px-7 !py-3.5 !text-base"><Plus className="h-5 w-5" /> Add New Listing</Link>}
      />
      {stats.totalProducts === 0 && (
        <section className="rounded-3xl bg-emerald p-6 text-left text-ivory shadow-card sm:p-8">
          <h2 className="font-display text-2xl font-semibold">List your first product</h2>
          <ol className="mt-4 grid gap-3 text-sm text-ivory/80 sm:grid-cols-2">
            <li className="rounded-2xl bg-ivory/10 px-4 py-3.5"><strong className="block text-brass">1. Add details</strong>Product name, photo, price and stock.</li>
            <li className="rounded-2xl bg-ivory/10 px-4 py-3.5"><strong className="block text-brass">2. Publish</strong>{shop.status === 'pending' ? SHOP_APPROVAL_MESSAGE : 'Your listing goes live on JAYVA right away.'}</li>
          </ol>
          <Link to="/seller/products?new=1" className="btn-brass mt-5 !px-7 !py-3.5"><Plus className="h-5 w-5" /> Add New Listing</Link>
        </section>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={Banknote} label="Total sales" value={formatPKR(stats.totalSales)} sub="Your items only, excl. cancelled" />
        <StatCard icon={ClipboardList} label="Orders" value={stats.totalOrders} sub={`${stats.pendingOrders} pending`} alert={stats.pendingOrders > 0} />
        <StatCard icon={Package} label="Products" value={stats.totalProducts} sub="Live in your shop" />
        <StatCard icon={Eye} label="Shop Visitors — today" value={(stats.shopVisitors?.today || 0).toLocaleString('en-PK')}
          sub={`Last 7 days: ${(stats.shopVisitors?.last7Days || 0).toLocaleString('en-PK')} · Total: ${(stats.shopVisitors?.total || 0).toLocaleString('en-PK')}${stats.shopVisitors?.demo ? ' (demo)' : ''}`} />
        <StatCard icon={BarChart3} label="Product views — today" value={(stats.shopVisitors?.productViews?.today || 0).toLocaleString('en-PK')}
          sub={`Last 7 days: ${(stats.shopVisitors?.productViews?.last7Days || 0).toLocaleString('en-PK')} · Total: ${(stats.shopVisitors?.productViews?.total || 0).toLocaleString('en-PK')}`} />
        <StatCard icon={Banknote} label="Earnings available" value={formatPKR(earnings.available)} sub="Ready for payout" />
        <StatCard icon={Timer} label="Pending earnings" value={formatPKR(earnings.pending)} sub="Awaiting delivery or payout date" />
        <StatCard icon={AlertTriangle} label="Low stock" value={stats.lowStock.length} sub="5 or fewer left" alert={stats.lowStock.length > 0} />
      </div>

      {(stats.shopVisitors?.topProducts || []).length > 0 && (
        <section className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="text-left font-display text-2xl font-semibold text-emerald">Most viewed products</h2>
          <p className="text-left text-sm text-charcoal/55">Your most viewed products{stats.shopVisitors?.demo ? ' (demo numbers)' : ''}</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {stats.shopVisitors.topProducts.map((p) => (
              <li key={p.slug} className="flex items-center gap-3 rounded-2xl bg-ivory p-3 text-left">
                <img src={p.image} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block text-xs text-charcoal/50">{p.views.toLocaleString('en-PK')} views</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="rounded-3xl bg-white p-6 shadow-card">
          <div className="flex items-center justify-between gap-3 text-left">
            <div>
              <h2 className="font-display text-2xl font-semibold text-emerald">Sales — last 14 days</h2>
              <p className="text-sm text-charcoal/55">Your items&rsquo; daily sales in PKR</p>
            </div>
            <TrendingUp className="h-6 w-6 text-brass" />
          </div>
          <div className="mt-6 flex h-48 items-end gap-1.5 sm:gap-2.5" role="img" aria-label="Bar chart of your daily sales for the last 14 days">
            {stats.salesLast14Days.map((d) => (
              <div key={d.date} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2" title={`${d.label}: ${formatPKR(d.revenue)} · ${d.orders} orders`}>
                <span className="text-[10px] font-bold text-emerald opacity-0 transition group-hover:opacity-100">{d.revenue ? Math.round(d.revenue / 1000) + 'k' : ''}</span>
                <div className={`w-full max-w-9 rounded-t-lg ${d.revenue ? 'bg-emerald group-hover:bg-brass' : 'bg-sage'}`} style={{ height: `${Math.max(3, (d.revenue / maxRevenue) * 72)}%` }} />
                <span className="hidden text-[10px] font-medium text-charcoal/45 sm:block">{d.label.split(' ')[0]}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-emerald p-6 text-left text-ivory shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold">Shop health</h2>
            <span className="rounded-full bg-brass px-3 py-1 text-sm font-bold text-emerald-deep">{healthScore}%</span>
          </div>
          <ul className="mt-6 space-y-4">
            {health.map((h) => (
              <li key={h.label} className="flex items-start gap-3">
                {h.ok
                  ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
                  : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-terracotta" />}
                <span>
                  <span className="block font-semibold">{h.label}</span>
                  <span className="block text-sm text-ivory/60">{h.hint}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex items-center gap-2 border-t border-ivory/15 pt-5 text-sm text-ivory/75">
            <Star className="h-4 w-4 fill-brass text-brass" />
            {shop.rating ? `${Number(shop.rating).toFixed(1)} rating · ${Number(shop.reviews || 0).toLocaleString()} reviews · ${Number(shop.followers || 0).toLocaleString()} followers` : 'New shop — ratings appear after your first orders.'}
          </div>
        </section>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="overflow-hidden rounded-3xl bg-white shadow-card">
          <div className="flex items-center justify-between px-6 py-5">
            <h2 className="font-display text-2xl font-semibold text-emerald">Recent orders</h2>
            <Link to="/seller/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald hover:text-brass">View all <ChevronRight className="h-4 w-4" /></Link>
          </div>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead><tr className="border-y border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
                <th className="px-6 py-3 font-bold">Order</th><th className="px-4 py-3 font-bold">Customer</th>
                <th className="px-4 py-3 font-bold">Your items</th><th className="px-4 py-3 font-bold">Your total</th><th className="px-6 py-3 font-bold">Status</th>
              </tr></thead>
              <tbody>
                {myOrders.slice(0, 6).map((o) => (
                  <tr key={o.orderNumber} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                    <td className="px-6 py-3.5 font-semibold text-emerald">{o.orderNumber}</td>
                    <td className="px-4 py-3.5">{o.customer.name}<span className="block text-xs text-charcoal/45">{o.customer.city}</span></td>
                    <td className="px-4 py-3.5">{o.items.reduce((n, i) => n + i.qty, 0)}</td>
                    <td className="px-4 py-3.5 font-semibold">{formatPKR(o.itemsTotal)}</td>
                    <td className="px-6 py-3.5"><span className={statusBadge(o.itemStatus)}>{STATUS_LABEL[o.itemStatus] || o.itemStatus}</span></td>
                  </tr>
                ))}
                {myOrders.length === 0 && <tr><td colSpan="5" className="px-6 py-10 text-center text-charcoal/50">No orders yet. Add a listing and share your shop link to get your first sale. <Link to="/seller/products?new=1" className="font-semibold text-emerald hover:underline">Add New Listing</Link></td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-card">
          <h2 className="text-left font-display text-2xl font-semibold text-emerald">Top products</h2>
          <p className="text-left text-sm text-charcoal/55">By sales value</p>
          <ul className="mt-5 space-y-3">
            {stats.topProducts.map((p) => (
              <li key={p.slug} className="flex items-center gap-3 rounded-2xl bg-ivory p-3 text-left">
                <img src={p.image} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{p.name}</span>
                  <span className="block text-xs text-charcoal/50">{p.qty} sold</span>
                </span>
                <span className="shrink-0 font-semibold text-emerald">{formatPKR(p.revenue)}</span>
              </li>
            ))}
            {stats.topProducts.length === 0 && <li className="rounded-2xl bg-sage px-4 py-3 text-sm font-semibold text-emerald">Your best sellers will appear here.</li>}
          </ul>
          <Link to="/seller/products" className="btn-ghost mt-5 w-full">Manage products</Link>
        </section>
      </div>
    </div>
  );
}

/* ================= Seller products ================= */

const emptyProduct = {
  name: '', brand: '', category: 'electronics', customCategory: '', price: '', oldPrice: '', stock: 10,
  unlimited: false, image: '', description: '', active: true, promoPercent: 3, rulesAgreed: false,
};

const LISTING_RULES = [
  'List only genuine products — the photo, brand and condition must match what the buyer receives.',
  'Use clear photos of your own product; do not copy photos from other sellers.',
  'Choose an accurate title and category so buyers can find your product easily.',
  'Enter accurate stock — the system never accepts orders beyond available stock.',
  'Set an honest price, with no fake discounts or hidden charges.',
  'Prohibited or illegal items are not allowed — such listings can lead to shop suspension.',
];

export function SellerProductsPage() {
  const { myProducts, saveProduct, deleteProduct, showToast, minPromoPercent, shop } = useSeller();
  const location = useLocation();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');
  const [stock, setStock] = useState('all');
  const [saving, setSaving] = useState(false);
  const stockCounts = myProducts.reduce((counts, product) => {
    const level = stockLevel(product);
    counts[level]++;
    return counts;
  }, { in: 0, low: 0, out: 0, unlimited: 0 });
  const canList = shop.status === 'approved';
  const wantsNew = Boolean(new URLSearchParams(location.search).get('new'));
  const [approvalNotice, setApprovalNotice] = useState(() => wantsNew && !canList);
  // "Add New Listing" buttons link here with ?new=1 so the listing form opens
  // directly — but only after Admin has approved the shop.
  const [editing, setEditing] = useState(() => (wantsNew && canList ? 'new' : null));
  const [form, setForm] = useState(() => ({ ...emptyProduct, promoPercent: minPromoPercent }));
  const [error, setError] = useState('');

  const list = myProducts.filter((p) => {
    if (stock !== 'all' && stockLevel(p) !== stock) return false;
    if (category !== 'all' && p.category !== category) return false;
    if (q && !`${p.name} ${p.brand}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const openNew = () => {
    if (!canList) { setApprovalNotice(true); setEditing(null); return; }
    setApprovalNotice(false);
    setForm({ ...emptyProduct, promoPercent: minPromoPercent }); setError(''); setEditing('new');
  };
  const openEdit = (p) => {
    setForm({
      name: p.name, brand: p.brand, category: p.category, customCategory: p.customCategory || '', price: p.price,
      oldPrice: p.oldPrice ?? '', stock: p.stock, unlimited: Boolean(p.unlimited),
      image: p.image || '', description: p.description || '', active: p.active !== false, promoPercent: promoOf(p), rulesAgreed: true,
    });
    setError(''); setEditing(p);
  };
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Product picture upload: read the chosen file, downscale it in the
  // browser (max 1200px, JPEG) so the saved listing stays light, and keep
  // the result as the product image. An image URL can still be pasted below.
  const onImageFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return setError('Choose a JPG, PNG or WebP product picture.');
    if (file.size > 10 * 1024 * 1024) return setError('That picture is too large. Please choose a picture under 10 MB.');
    const reader = new FileReader();
    reader.onerror = () => setError('That picture could not be read. Please try another one.');
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => setError('That picture could not be read. Please try another one.');
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let encoded = '';
        for (const maxWidth of [960, 760, 600, 440]) {
          const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const context = canvas.getContext('2d');
          context.fillStyle = '#FAF6EF';
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(img, 0, 0, canvas.width, canvas.height);
          encoded = canvas.toDataURL('image/jpeg', 0.76);
          if (encoded.length <= 70_000) break;
        }
        if (encoded.length > 70_000) return setError('This picture could not be compressed enough. Choose a smaller image or paste an image URL.');
        setForm((f) => ({ ...f, image: encoded }));
        setError('');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (String(form.name || '').trim().length < 3) return setError('Product name must be at least 3 characters.');
    if (!form.brand.trim()) return setError('Please enter the brand.');
    if (form.category === 'other' && String(form.customCategory || '').trim().length < 2) return setError('Please write your category name.');
    if (!(Number(form.price) > 0)) return setError('Enter a valid price above zero.');
    if (form.oldPrice !== '' && Number(form.oldPrice) < Number(form.price)) return setError('Old price should be higher than the selling price, or leave it empty.');
    if (!form.unlimited && (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0)) return setError('Stock must be 0 or more.');
    if (editing === 'new' && !canList) return setError(SHOP_APPROVAL_MESSAGE);
    if (!form.image.trim()) return setError('Please upload a product picture.');
    if (!(Number(form.promoPercent) >= minPromoPercent && Number(form.promoPercent) <= 100)) {
      return setError(`Percent must be at least ${minPromoPercent}%.`);
    }
    if (editing === 'new' && !form.rulesAgreed) return setError('Please read and agree to the listing rules, then publish.');
    setError("");
    setSaving(true);
    try {
    await saveProduct({
      name: String(form.name || '').trim(), brand: form.brand.trim(), category: form.category,
      customCategory: form.category === 'other' ? String(form.customCategory || '').trim() : '',
      price: Math.round(Number(form.price)),
      oldPrice: form.oldPrice === '' ? null : Math.round(Number(form.oldPrice)),
      stock: form.unlimited ? Number(form.stock || 0) : Number(form.stock),
      unlimited: form.unlimited, image: form.image.trim(),
      description: String(form.description || '').trim(), active: form.active, promoPercent: Number(form.promoPercent),
      featured: editing !== 'new' ? Boolean(editing.featured) : false,
      trending: editing !== 'new' ? Boolean(editing.trending) : false,
      deal: editing !== 'new' ? Boolean(editing.deal) : false,
      rulesAgreed: form.rulesAgreed,
    }, editing === 'new' ? null : editing.slug);
      setEditing(null);
    } catch (err) { setError(err.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-6">
      <PageHead
        title="My Products"
        sub={`${myProducts.length} products`}
        action={<button onClick={openNew} className="btn-brass !px-7 !py-3.5 !text-base"><Plus className="h-5 w-5" /> Add New Listing</button>}
      />
      {(approvalNotice || !canList) && (
        <p className="flex items-start gap-3 rounded-3xl bg-brass/15 px-6 py-4 text-left text-sm font-semibold text-emerald" role="status">
          <Timer className="mt-0.5 h-5 w-5 shrink-0 text-brass" />
          {shop.status === 'pending' ? SHOP_APPROVAL_MESSAGE : 'Your shop is suspended by JAYVA Admin, so new listings are blocked.'}
        </p>
      )}
      <div className="flex flex-wrap gap-2" aria-label="Inventory status">
        {[
          ['all', 'All stock', myProducts.length],
          ['low', 'Low stock (1–5)', stockCounts.low],
          ['out', 'Out of stock', stockCounts.out],
        ].map(([value, label, count]) => (
          <button key={value} type="button" aria-pressed={stock === value}
            className={stock === value ? 'btn-primary !rounded-lg' : 'btn-ghost !rounded-lg'}
            onClick={() => setStock(value)}>{label} <span className="tabular-nums">({count})</span></button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your products…" className="input !pl-11" aria-label="Search your products" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="input !w-auto" aria-label="Filter by category">
          <option value="all">All categories</option>
          {catalogCategories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>

      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead><tr className="border-b border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3.5 font-bold">Product</th><th className="px-4 py-3.5 font-bold">Category</th>
              <th className="px-4 py-3.5 font-bold">Price</th><th className="px-4 py-3.5 font-bold">Percent</th><th className="px-4 py-3.5 font-bold">Stock</th>
              <th className="px-4 py-3.5 font-bold">Visible</th><th className="px-6 py-3.5 text-right font-bold">Actions</th>
            </tr></thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.slug} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5">
                    <span className="flex items-center gap-3">
                      <img src={p.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                      <span className="min-w-0">
                        <Link to={`/product/${p.slug}`} className="block max-w-64 truncate font-semibold hover:text-emerald">{p.name}</Link>
                        <span className="block text-xs text-charcoal/45">{p.brand}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-charcoal/70">{p.category === 'other' && p.customCategory ? `Other: ${p.customCategory}` : (catalogCategories.find((c) => c.slug === p.category)?.name || p.category)}</td>
                  <td className="px-4 py-3.5 font-semibold">{formatPKR(p.price)}</td>
                  <td className="px-4 py-3.5"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${promoOf(p) > minPromoPercent ? 'bg-emerald text-brass' : 'bg-sage text-emerald'}`}>{promoOf(p)}%{promoOf(p) > minPromoPercent ? ' · Promoted' : ''}</span></td>
                  <td className="px-4 py-3.5">
                    {p.unlimited
                      ? <span className="rounded-full bg-sage px-2.5 py-1 text-[11px] font-bold text-emerald">Unlimited</span>
                      : p.stock <= 0
                        ? <span className="rounded-full bg-terracotta/15 px-2.5 py-1 text-[11px] font-bold text-terracotta">Sold out</span>
                        : <span className={p.stock <= 5 ? 'font-bold text-terracotta' : ''}>{p.stock}{p.stock <= 5 ? ' · low' : ''}</span>}
                  </td>
                  <td className="px-4 py-3.5">{p.active === false ? <span className="text-charcoal/45">Hidden</span> : shop.status === 'pending' ? <span className="font-semibold text-brass">Awaiting approval</span> : shop.status === 'suspended' ? <span className="font-semibold text-terracotta">Suspended</span> : <span className="font-semibold text-emerald">Live</span>}</td>
                  <td className="px-6 py-3.5">
                    <span className="flex justify-end gap-2">
                      <button onClick={() => openEdit(p)} className="btn-ghost !px-4 !py-2"><Pencil className="h-4 w-4" /> Edit</button>
                      <button
                        onClick={() => { if (window.confirm('Remove this product from your shop?')) deleteProduct(p.slug).catch(error => showToast(error.message)); }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-terracotta/30 bg-white px-4 py-2 text-sm font-semibold text-terracotta transition hover:bg-terracotta/10"
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    </span>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr><td colSpan="7" className="px-6 py-12 text-center text-charcoal/50">
                  {myProducts.length === 0 ? (
                    <>
                      <span className="block font-display text-2xl font-semibold text-emerald">Your shop is empty — add your first listing</span>
                      <span className="mx-auto mt-2 block max-w-md text-sm">{canList ? 'Tap Add New Listing, upload the product picture, fill in the name, price and stock, agree to the listing rules and publish.' : SHOP_APPROVAL_MESSAGE}</span>
                      <button onClick={openNew} className="btn-brass mt-5 !px-7 !py-3.5"><Plus className="h-5 w-5" /> Add New Listing</button>
                    </>
                  ) : (
                    <>No products match your search. <button onClick={openNew} className="font-semibold text-emerald hover:underline">Add New Listing</button></>
                  )}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (editing !== 'new' || canList) && (
        <Modal title={editing === 'new' ? 'Add New Listing' : 'Edit product'} onClose={() => setEditing(null)} wide>
          <form onSubmit={submit} className="space-y-4 text-left" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="sp-name">Product name *</label>
                <input id="sp-name" value={form.name} onChange={set('name')} className="input" placeholder="e.g. Wireless Earbuds Pro" />
              </div>
              <div>
                <label className="label" htmlFor="sp-brand">Brand *</label>
                <input id="sp-brand" value={form.brand} onChange={set('brand')} className="input" placeholder="Brand name" />
              </div>
              <div>
                <label className="label" htmlFor="sp-category">Category *</label>
                <select id="sp-category" value={form.category} onChange={set('category')} className="input">
                  {catalogCategories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                </select>
              </div>
              {form.category === 'other' && (
                <div>
                  <label className="label" htmlFor="sp-custom-category">Your category name *</label>
                  <input id="sp-custom-category" value={form.customCategory} onChange={set('customCategory')} className="input" placeholder="e.g. Pet Supplies" />
                </div>
              )}
              <div>
                <label className="label" htmlFor="sp-price">Price (Rs.) *</label>
                <input id="sp-price" type="number" min="1" value={form.price} onChange={set('price')} className="input" placeholder="4999" />
              </div>
              <div>
                <label className="label" htmlFor="sp-old">Old price (Rs., optional)</label>
                <input id="sp-old" type="number" min="0" value={form.oldPrice} onChange={set('oldPrice')} className="input" placeholder="6999" />
              </div>
              <div>
                <label className="label" htmlFor="sp-stock">Stock quantity</label>
                <input id="sp-stock" type="number" min="0" value={form.stock} onChange={set('stock')} disabled={form.unlimited} className="input disabled:opacity-40" />
                <p className="mt-1 text-xs text-charcoal/50">Buyers can never order more than this stock.</p>
              </div>
              <div className="flex items-end">
                <div className="w-full">
                  <Toggle label="Unlimited orders" hint="No stock limit for this product" checked={form.unlimited} onChange={(v) => setForm((f) => ({ ...f, unlimited: v }))} />
                </div>
              </div>
              <div className="sm:col-span-2">
                <span className="label">Product picture *</span>
                <label
                  htmlFor="sp-image-upload"
                  className="flex min-h-44 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-brass/70 bg-ivory px-4 py-6 text-center transition hover:border-emerald hover:bg-sage/50"
                >
                  {form.image ? (
                    <>
                      <img src={form.image} alt="Product preview" className="aspect-[4/3] w-full max-w-64 rounded-2xl object-cover shadow-card" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      <span className="mt-1 inline-flex items-center gap-2 text-sm font-bold text-emerald"><RefreshCw className="h-4 w-4" /> Change picture</span>
                    </>
                  ) : (
                    <>
                      <span className="grid h-14 w-14 place-items-center rounded-full bg-emerald text-brass"><ImagePlus className="h-7 w-7" /></span>
                      <span className="font-display text-xl font-semibold text-emerald">Upload product picture</span>
                      <span className="text-sm text-charcoal/55">Tap here to choose a photo from your phone or computer</span>
                    </>
                  )}
                </label>
                <input id="sp-image-upload" type="file" accept="image/*" onChange={onImageFile} className="sr-only" aria-label="Upload product picture" />
                {form.image && (
                  <button type="button" onClick={() => setForm((f) => ({ ...f, image: '' }))} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-terracotta/30 bg-white px-4 py-2 text-sm font-semibold text-terracotta transition hover:bg-terracotta/10">
                    <Trash2 className="h-4 w-4" /> Remove picture
                  </button>
                )}
                <div className="mt-4">
                  <label className="label" htmlFor="sp-image">Or paste an image URL</label>
                  <input id="sp-image" value={form.image.startsWith('data:') ? '' : form.image} onChange={set('image')} className="input" placeholder="https://…" />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="sp-desc">Description</label>
                <textarea id="sp-desc" rows="3" value={form.description} onChange={set('description')} className="input" placeholder="Describe your product honestly — features, warranty, what's in the box." />
              </div>
            </div>
            <div className="rounded-2xl border border-brass/50 bg-ivory p-5">
              <p className="flex items-center gap-2 font-display text-xl font-semibold text-emerald"><Percent className="h-5 w-5 text-brass" /> Percent</p>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[minPromoPercent, 5, 10].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
                  <button
                    key={v} type="button"
                    onClick={() => setForm((f) => ({ ...f, promoPercent: v }))}
                    className={`rounded-2xl px-3 py-3 text-center transition ${Number(form.promoPercent) === v ? 'bg-emerald text-ivory shadow-card' : 'bg-white text-charcoal/70 ring-1 ring-charcoal/10 hover:ring-brass'}`}
                  >
                    <span className="block font-display text-2xl font-semibold">{v}%</span>
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-3">
                <label className="label !mb-0" htmlFor="sp-promo">Percent (%)</label>
                <input id="sp-promo" type="number" min={minPromoPercent} max="100" step="0.5" value={form.promoPercent} onChange={set('promoPercent')} className="input !w-32" />
              </div>
            </div>
            {editing === 'new' && (
              <div className="rounded-2xl bg-sage/60 p-5">
                <p className="flex items-center gap-2 font-display text-xl font-semibold text-emerald"><ShieldCheck className="h-5 w-5 text-brass" /> Listing rules — platform rules</p>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-charcoal/75">
                  {LISTING_RULES.map((rule) => <li key={rule}>{rule}</li>)}
                </ul>
                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl bg-white px-4 py-3.5 text-sm font-medium text-charcoal/80">
                  <input type="checkbox" checked={form.rulesAgreed} onChange={(e) => setForm((f) => ({ ...f, rulesAgreed: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-emerald" />
                  <span>I agree to the listing rules.</span>
                </label>
              </div>
            )}
            <Toggle label="Visible on JAYVA" hint="Hidden products stay in your shop but buyers cannot see or order them" checked={form.active} onChange={(v) => setForm((f) => ({ ...f, active: v }))} />
            {error && <p className="rounded-xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta" role="alert">{error}</p>}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditing(null)} className="btn-ghost">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary">{editing === 'new' ? 'Publish listing' : 'Save changes'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}


/* ================= Seller orders ================= */

const SELLER_ORDER_FLOW = ['Pending', 'Confirmed', 'On the way', 'Delivered'];
const SELLER_TABS = [
  ['All', 'All Orders'],
  ['Pending', 'New Orders'],
  ['Confirmed', 'Processing Orders'],
  ['On the way', 'Shipped Orders'],
  ['Delivered', 'Delivered Orders'],
  ['Cancelled', 'Cancelled Orders'],
];

function SellerCancelForm({ order }) {
  const { updateOrderStatus } = useSeller();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[4]);
  if (!['Pending', 'Confirmed'].includes(order.itemStatus)) return null;
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-ghost !px-4 !py-2.5 text-terracotta">
        Cancel order
      </button>
    );
  }
  return (
    <form
      className="w-full rounded-2xl bg-ivory p-4"
      onSubmit={(e) => { e.preventDefault(); updateOrderStatus(order.orderNumber, 'Cancelled', reason); setOpen(false); }}
    >
      <label className="label" htmlFor={`seller-cancel-${order.orderNumber}`}>Reason for cancellation</label>
      <select id={`seller-cancel-${order.orderNumber}`} className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
        {CANCEL_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <p className="mt-2 text-xs text-charcoal/60">Only your items will be cancelled and their stock restored. Shipped or delivered orders cannot be cancelled.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button className="rounded-full bg-terracotta px-5 py-2.5 text-sm font-bold text-white transition hover:opacity-90">Confirm Cancel</button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost !px-4 !py-2">Keep order</button>
      </div>
    </form>
  );
}

export function SellerOrdersPage() {
  const { myOrders, updateOrderStatus } = useSeller();
  const [filter, setFilter] = useState('All');
  const list = myOrders.filter((o) => filter === 'All' || o.itemStatus === filter);
  const countFor = (f) => (f === 'All' ? myOrders.length : myOrders.filter((o) => o.itemStatus === f).length);

  return (
    <div className="space-y-6">
      <PageHead title="Orders" sub="Only orders containing your items — New → Processing → Shipped → Delivered." />
      <div className="flex flex-wrap items-center justify-center gap-2 text-center" role="tablist" aria-label="Seller order status tabs">
        {SELLER_TABS.map(([value, label]) => (
          <button
            key={value} type="button" role="tab" aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`max-w-full whitespace-nowrap rounded-full px-4 py-2 text-center text-sm font-semibold transition ${filter === value ? 'bg-emerald text-ivory' : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}
          >
            {label} <span className={filter === value ? 'text-brass' : 'text-charcoal/40'}>({countFor(value)})</span>
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {list.map((o) => {
          const next = SELLER_ORDER_FLOW[SELLER_ORDER_FLOW.indexOf(o.itemStatus) + 1];
          return (
            <article key={o.orderNumber} className="rounded-3xl bg-white p-6 text-left shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-xl font-semibold text-emerald">{o.orderNumber}</p>
                  <p className="text-sm text-charcoal/55">{formatDate(o.date)} · {o.payment}</p>
                </div>
                <span className={statusBadge(o.itemStatus)}>{STATUS_LABEL[o.itemStatus] || o.itemStatus}</span>
              </div>
              <ul className="mt-4 space-y-3 border-t border-charcoal/5 pt-4">
                {o.items.map((i) => (
                  <li key={i.slug} className="flex items-center gap-3">
                    <img src={i.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{i.name}</span>
                      <span className="block text-sm text-charcoal/55">
                        {formatPKR(i.price)} × {i.qty} · {i.promoPercent ?? 3}% promoted
                        {' '}· deduction {formatPKR(Math.round(i.price * i.qty * (Number(i.promoPercent ?? 3) / 100)))}
                      </span>
                    </span>
                    <span className="font-semibold text-emerald">{formatPKR(i.price * i.qty)}</span>
                  </li>
                ))}
              </ul>
              {o.itemStatus === 'Cancelled' && o.cancelReason && (
                <p className="mt-4 rounded-2xl bg-terracotta/10 px-4 py-3 text-sm font-medium text-terracotta">
                  Cancelled — reason: {o.cancelReason}. Stock has been restored.
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-end justify-between gap-4 border-t border-charcoal/5 pt-4">
                <div className="text-sm text-charcoal/65">
                  <p><strong className="text-charcoal">{o.customer.name}</strong> · {o.customer.phone}</p>
                  <p>{o.customer.address}, {o.customer.city}</p>
                  <p className="mt-1">Your items total: <strong className="text-emerald">{formatPKR(o.itemsTotal)}</strong></p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {next && o.itemStatus !== 'Cancelled' && (
                    <button onClick={() => updateOrderStatus(o.orderNumber, next)} className="btn-primary !px-5 !py-2.5">
                      Mark {STATUS_LABEL[next]}
                    </button>
                  )}
                  <SellerCancelForm order={o} />
                  {!next && o.itemStatus !== 'Cancelled' && (
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald">
                      <CheckCircle2 className="h-4 w-4 text-brass" /> Delivered — earnings released
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
        {list.length === 0 && (
          <div className="rounded-3xl border border-dashed border-emerald/25 bg-white px-6 py-16 text-center">
            <p className="font-display text-2xl font-semibold text-emerald">
              No {filter === 'All' ? '' : `${SELLER_TABS.find(([v]) => v === filter)?.[1].toLowerCase()} `}
            </p>
            <p className="mt-2 text-sm text-charcoal/60">Orders containing your items will appear here.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= Seller return / refund requests ================= */

export function SellerReturnsPage() {
  const { returns, decideReturn } = useSeller();
  const [filter, setFilter] = useState('All');
  const [notes, setNotes] = useState({});
  const filters = ['All', 'Pending', 'Approved', 'Rejected', 'Refund paid'];
  const list = filter === 'All' ? returns : returns.filter((r) => r.status === filter);
  return (
    <div className="space-y-6">
      <PageHead title="Return / Refund Requests" sub="Buyer requests for your shop — you approve or reject them, then mark the refund as paid." />
      <div className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f} type="button" onClick={() => setFilter(f)}
            className={`max-w-full whitespace-nowrap rounded-full px-4 py-2 text-center text-sm font-semibold transition ${filter === f ? 'bg-emerald text-ivory' : 'bg-white text-charcoal/70 shadow-card hover:text-emerald'}`}
          >
            {f} <span className={filter === f ? 'text-brass' : 'text-charcoal/40'}>
              ({f === 'All' ? returns.length : returns.filter((r) => r.status === f).length})
            </span>
          </button>
        ))}
      </div>
      <div className="space-y-4">
        {list.map((r) => (
          <article key={r.id} className="rounded-3xl bg-white p-6 text-left shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-display text-xl font-semibold text-emerald">{r.reference}</p>
                <p className="text-sm text-charcoal/55">
                  Order {r.orderNumber} · {r.buyerName || r.buyerEmail} · {formatDate(r.createdAt)}
                </p>
              </div>
              <span className={statusBadge(r.status)}>{r.status}</span>
            </div>
            <ul className="mt-4 space-y-2.5 border-t border-charcoal/5 pt-4">
              {(r.items || []).map((i) => (
                <li key={i.slug} className="flex items-center gap-3">
                  <img src={i.image} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{i.name}</span>
                  <span className="text-sm text-charcoal/55">{formatPKR(i.price)} × {i.qty}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid gap-2 rounded-2xl bg-ivory p-4 text-sm sm:grid-cols-3">
              <div><dt className="text-charcoal/55">Reason</dt><dd className="font-semibold">{r.reason}</dd></div>
              <div><dt className="text-charcoal/55">Refund to buyer</dt><dd className="font-semibold text-emerald">{formatPKR(r.refundAmount)}</dd></div>
              <div><dt className="text-charcoal/55">Payout adjustment</dt><dd className="font-semibold text-terracotta">− {formatPKR(r.payoutAdjustment)}</dd></div>
            </dl>
            {r.note && <p className="mt-3 text-sm text-charcoal/65">Buyer note: {r.note}</p>}
            {r.payoutAdjustmentNote && <p className="mt-1 text-xs text-charcoal/50">{r.payoutAdjustmentNote}</p>}
            {(r.status === 'Pending' || r.status === 'Approved') && (
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <input
                  value={notes[r.id] || ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
                  placeholder="Decision note (optional)"
                  className="input min-w-52 flex-1"
                  aria-label={`Decision note for ${r.reference}`}
                />
                {r.status === 'Pending' && (
                  <>
                    <button onClick={() => decideReturn(r.id, 'Approved', notes[r.id] || '')} className="btn-primary !px-5 !py-2.5">Approve</button>
                    <button onClick={() => decideReturn(r.id, 'Rejected', notes[r.id] || '')} className="btn-ghost !px-4 !py-2.5 text-terracotta">Reject</button>
                  </>
                )}
                {r.status === 'Approved' && (
                  <button onClick={() => decideReturn(r.id, 'Refund paid', notes[r.id] || '')} className="btn-brass !px-5 !py-2.5">Mark refund paid</button>
                )}
              </div>
            )}
            {r.status !== 'Pending' && (
              <p className="mt-3 text-sm text-charcoal/60">
                {r.status} {r.decidedBy ? `by ${r.decidedBy}` : ''}{r.decidedAt ? ` · ${formatDate(r.decidedAt)}` : ''}
                {r.decisionNote ? ` · ${r.decisionNote}` : ''}
                {r.status === 'Approved' && ' — pay the buyer, then mark the refund as paid. It will be adjusted from your payout.'}
              </p>
            )}
          </article>
        ))}
        {list.length === 0 && (
          <div className="rounded-3xl border border-dashed border-emerald/25 bg-white px-6 py-16 text-center">
            <p className="font-display text-2xl font-semibold text-emerald">No return requests</p>
            <p className="mt-2 text-sm text-charcoal/60">Buyer return requests on delivered orders will appear here.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= Seller earnings ================= */

const payoutDateFormat = new Intl.DateTimeFormat('en-PK', {
  day: 'numeric', month: 'short', year: 'numeric',
  hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Karachi',
});

function PayoutTiming({ order, days }) {
  if (order.payoutStatus === 'Paid') {
    return order.paidAt
      ? <time dateTime={order.paidAt}>Paid {payoutDateFormat.format(new Date(order.paidAt))} PKT</time>
      : 'Paid';
  }
  if (order.itemStatus === 'Cancelled') return 'Cancelled';
  if (!order.payoutDueDate) {
    return order.itemStatus === 'Delivered' ? 'Awaiting delivery timestamp' : 'Payout date is set after delivery';
  }
  return (
    <>
      <time dateTime={order.payoutDueDate} className="font-semibold text-emerald">
        {order.payoutStatus === 'Pending' ? 'Available on ' : 'Available since '}
        {payoutDateFormat.format(new Date(order.payoutDueDate))} PKT
      </time>
      {order.payoutStatus === 'Pending' && (
        <span className="mt-1 block text-xs">Released {days} {days === 1 ? 'day' : 'days'} after delivery.</span>
      )}
    </>
  );
}

export function SellerEarningsPage() {
  const { earnings, db, savePayoutMethod } = useSeller();
  const [method, setMethod] = useState(() => ({ ...db.payoutMethod }));
  const set = (key) => (e) => setMethod((m) => ({ ...m, [key]: e.target.value }));

  return (
    <div className="space-y-6">
      <PageHead title="Earnings" sub={`Payout schedule: ${earnings.payoutScheduleLabel || 'Weekly (7 days after delivery)'}.`} />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={Banknote} label="Available" value={formatPKR(earnings.available)} sub="Due date reached — payout ready" />
        <StatCard icon={Timer} label="Pending" value={formatPKR(earnings.pending)} sub="Awaiting delivery or payout date" />
        <StatCard icon={Banknote} label="Total earned" value={formatPKR(earnings.totalEarned)} sub="Delivered, after deduction" />
        <StatCard icon={CheckCircle2} label="Paid out" value={formatPKR(earnings.paidOut)} sub="Sent to you so far" />
      </div>

      <section className="rounded-3xl bg-emerald p-7 text-left text-ivory shadow-card">
        <h2 className="font-display text-2xl font-semibold">How your money flows</h2>
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
          <div className="rounded-2xl bg-ivory/10 px-5 py-4">
            <dt className="text-ivory/65">Delivered sales (gross)</dt>
            <dd className="mt-1 font-display text-2xl font-semibold">{formatPKR(earnings.grossSales - (earnings.pendingGross || 0))}</dd>
          </div>
          <div className="rounded-2xl bg-ivory/10 px-5 py-4">
            <dt className="text-ivory/65">Platform deduction</dt>
            <dd className="mt-1 font-display text-2xl font-semibold">− {formatPKR(earnings.commissionCharged)}</dd>
          </div>
          <div className="rounded-2xl bg-ivory/10 px-5 py-4">
            <dt className="text-ivory/65">You earned</dt>
            <dd className="mt-1 font-display text-2xl font-semibold text-brass">{formatPKR(earnings.totalEarned)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-ivory/65">
          After delivery, your payout becomes available <strong className="text-ivory">{earnings.payoutScheduleLabel || 'Weekly (7 days after delivery)'}</strong>,
          then the Admin marks it as Paid — every order's status is shown clearly below: Pending → Available → Paid.
          {earnings.returnAdjustments > 0 && <> Approved return/refund adjustments totalling <strong className="text-brass">− {formatPKR(earnings.returnAdjustments)}</strong> have been adjusted from your payout.</>}
        </p>
      </section>

      <section className="overflow-hidden rounded-3xl bg-white shadow-card">
        <h2 className="px-6 py-5 text-left font-display text-2xl font-semibold text-emerald">Deduction by order</h2>
        <div className="max-w-full overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead><tr className="border-y border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
              <th className="px-6 py-3 font-bold">Order</th><th className="px-4 py-3 font-bold">Items (percent)</th>
              <th className="px-4 py-3 font-bold">Sale</th><th className="px-4 py-3 font-bold">Deduction</th>
              <th className="px-4 py-3 font-bold">You receive</th><th className="px-4 py-3 font-bold">Payout date</th><th className="px-6 py-3 font-bold">Payout status</th>
            </tr></thead>
            <tbody>
              {(earnings.orderBreakdown || []).map((o) => (
                <tr key={o.orderNumber} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                  <td className="px-6 py-3.5 font-semibold text-emerald">
                    {o.orderNumber}
                    {o.payoutStatus === 'Pending' && (
                      <div className="mt-2 max-w-48 text-xs font-normal text-charcoal/70 md:hidden">
                        <PayoutTiming order={o} days={earnings.payoutScheduleDays ?? 7} />
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-charcoal/70">{o.items.map((i) => `${i.name} (${i.promoPercent}%)`).join(', ')}</td>
                  <td className="px-4 py-3.5">{formatPKR(o.itemsTotal)}</td>
                  <td className="px-4 py-3.5 font-semibold text-terracotta">
                    − {formatPKR(o.commission)}
                    {o.returnAdjustment > 0 && (
                      <span className="block text-xs font-semibold">Return adjustment − {formatPKR(o.returnAdjustment)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-emerald">{formatPKR(o.net)}</td>
                  <td className="px-4 py-3.5 text-charcoal/60">
                    <PayoutTiming order={o} days={earnings.payoutScheduleDays ?? 7} />
                  </td>
                  <td className="px-6 py-3.5"><span className={statusBadge(o.payoutStatus)}>{o.payoutStatus}</span></td>
                </tr>
              ))}
              {(earnings.orderBreakdown || []).length === 0 && (
                <tr><td colSpan="7" className="px-6 py-10 text-center text-charcoal/50">No orders yet — deductions will be shown clearly here after your first sale.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="overflow-hidden rounded-3xl bg-white shadow-card">
          <h2 className="px-6 py-5 text-left font-display text-2xl font-semibold text-emerald">Payout history</h2>
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="border-y border-emerald/10 bg-ivory text-xs uppercase tracking-wider text-charcoal/50">
                <th className="px-6 py-3 font-bold">Reference</th><th className="px-4 py-3 font-bold">Date</th>
                <th className="px-4 py-3 font-bold">Method</th><th className="px-4 py-3 font-bold">Amount</th><th className="px-6 py-3 font-bold">Status</th>
              </tr></thead>
              <tbody>
                {(earnings.payouts || []).map((p) => (
                  <tr key={p.id || p.reference} className="border-b border-charcoal/5 last:border-0 hover:bg-ivory/60">
                    <td className="px-6 py-3.5 font-semibold text-emerald">{p.reference}</td>
                    <td className="px-4 py-3.5 text-charcoal/60">{new Date(p.date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                    <td className="px-4 py-3.5">{p.method}</td>
                    <td className="px-4 py-3.5 font-semibold">{formatPKR(p.amount)}</td>
                    <td className="px-6 py-3.5"><span className={statusBadge(p.status === 'Paid' ? 'Delivered' : 'Pending')}>{p.status}</span></td>
                  </tr>
                ))}
                {(earnings.payouts || []).length === 0 && (
                  <tr><td colSpan="5" className="px-6 py-10 text-center text-charcoal/50">No payouts yet — your first delivered order starts your earnings.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="px-6 py-4 text-left text-xs text-charcoal/45">Demo payout history while JAYVA is in its launch phase.</p>
        </section>

        <section className="h-fit rounded-3xl bg-white p-6 text-left shadow-card">
          <h2 className="font-display text-2xl font-semibold text-emerald">Payout method</h2>
          <p className="mt-1 text-sm text-charcoal/60">Where JAYVA sends your earnings. No real payment is processed in demo mode.</p>
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => { e.preventDefault(); savePayoutMethod(method); }}
          >
            <div>
              <label className="label" htmlFor="pay-method">Method</label>
              <select id="pay-method" value={method.method} onChange={set('method')} className="input">
                <option value="bank">Bank transfer</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pay-title">Account title</label>
              <input id="pay-title" name="title" autoComplete="name" value={method.accountTitle} onChange={set('accountTitle')} className="input" placeholder="Name on the account" />
            </div>
            {true && (
              <div>
                <label className="label" htmlFor="pay-bank">Bank name</label>
                <input id="pay-bank" value={method.bankName} onChange={set('bankName')} className="input" placeholder="e.g. Meezan Bank" />
              </div>
            )}
            <div>
              <label className="label" htmlFor="pay-number">IBAN / account number</label>
              <input id="pay-number" value={method.accountNumber} onChange={set('accountNumber')} className="input" placeholder="PK00XXXX0000000000000000" />
            </div>
            <button type="submit" className="btn-primary w-full">Save payout method</button>
          </form>
        </section>
      </div>
    </div>
  );
}

/* ================= Shop settings ================= */

export function SellerSettingsPage() {
  const { shop, saveShop } = useSeller();
  const blank = { name: '', description: '', city: '', phone: '', logo: '', banner: '', deliveryPolicy: '', returnsPolicy: '', vacationMode: false };
  const [form, setForm] = useState(() => ({ ...blank, ...shop }));
  useEffect(() => { setForm((f) => ({ ...blank, ...shop, ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== false)) })); }, [shop.slug]);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="space-y-6">
      <PageHead
        title="Shop Settings"
        sub="Your public shop identity, policies and availability."
        action={<Link to={`/shop/${shop.slug}`} className="btn-ghost"><Eye className="h-4 w-4" /> View public shop</Link>}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveShop({
            name: String(form.name || '').trim(), description: String(form.description || '').trim(), city: String(form.city || '').trim(),
            phone: String(form.phone || '').trim(), logo: String(form.logo || '').trim(), banner: String(form.banner || '').trim(),
            deliveryPolicy: String(form.deliveryPolicy || '').trim(), returnsPolicy: String(form.returnsPolicy || '').trim(),
            vacationMode: Boolean(form.vacationMode),
          });
        }}
        className="grid gap-6 lg:grid-cols-2"
      >
        <section className="rounded-3xl bg-white p-6 text-left shadow-card">
          <h2 className="font-display text-2xl font-semibold text-emerald">Shop identity</h2>
          <div className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="shop-name">Shop name</label>
              <input id="shop-name" name="name" autoComplete="organization" value={form.name} onChange={set('name')} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="shop-desc">Description</label>
              <textarea id="shop-desc" rows="3" value={form.description} onChange={set('description')} className="input" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="shop-city">City</label>
                <input id="shop-city" name="city" autoComplete="address-level2" value={form.city} onChange={set('city')} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="shop-phone">Contact phone</label>
                <input id="shop-phone" name="phone" autoComplete="tel" value={form.phone} onChange={set('phone')} className="input" />
              </div>
              <div>
                <label className="label" htmlFor="shop-logo">Logo URL</label>
                <input id="shop-logo" value={form.logo} onChange={set('logo')} className="input" placeholder="https://…" />
              </div>
              <div>
                <label className="label" htmlFor="shop-banner">Banner URL</label>
                <input id="shop-banner" value={form.banner} onChange={set('banner')} className="input" placeholder="https://…" />
              </div>
            </div>
            {(form.banner || form.logo) && (
              <div className="overflow-hidden rounded-2xl shadow-card">
                {form.banner && <img src={form.banner} alt="Shop banner preview" className="aspect-[16/6] w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />}
              </div>
            )}
          </div>
        </section>

        <section className="rounded-3xl bg-white p-6 text-left shadow-card">
          <h2 className="font-display text-2xl font-semibold text-emerald">Policies &amp; availability</h2>
          <div className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="shop-delivery">Delivery policy</label>
              <textarea id="shop-delivery" rows="2" value={form.deliveryPolicy} onChange={set('deliveryPolicy')} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="shop-returns">Returns policy</label>
              <textarea id="shop-returns" rows="2" value={form.returnsPolicy} onChange={set('returnsPolicy')} className="input" />
            </div>
            <Toggle
              label="Vacation mode"
              hint="Hide your products from buyers while you are away"
              checked={Boolean(form.vacationMode)}
              onChange={(v) => setForm((f) => ({ ...f, vacationMode: v }))}
            />
            <div className="rounded-2xl bg-ivory p-4 text-sm leading-relaxed text-charcoal/65">
              <p className="flex items-center gap-2 font-semibold text-emerald"><ShieldCheck className="h-4 w-4 text-brass" /> Platform rules reminder</p>
              <p className="mt-1">Original products, accurate stock and on-time dispatch keep your shop approved. Fraud or wrong products will suspend your shop.</p>
            </div>
            <div className="rounded-2xl bg-emerald p-5 text-ivory">
              <p className="text-xs font-bold uppercase tracking-wider text-brass">Your shop link</p>
              <p className="mt-1 break-all font-semibold">jayva.pk/shop/{shop.slug}</p>
              <p className="mt-1 text-sm text-ivory/65">Share it anywhere — buyers land straight on your shop.</p>
            </div>
          </div>
        </section>
        <div className="flex justify-end lg:col-span-2">
          <button type="submit" className="btn-primary px-8">Save shop settings</button>
        </div>
      </form>
    </div>
  );
}

/* ================= Public shop page (buyer side) ================= */

export function PublicShopPage() {
  const { slug } = useParams();
  const { products, shops, showToast, stockOf } = useStore();
  const [following, setFollowing] = useState(() => {
    try { return JSON.parse(localStorage.getItem('jayva:followedShops') || '[]').includes(slug); }
    catch { return false; }
  });
  const shop = shops.find((s) => s.slug === slug);
  const shopProducts = useMemo(() => products.filter((p) => p.shopSlug === slug).sort(rankCompare(stockOf)), [products, slug, stockOf]);

  if (!shop || shop.status === 'suspended') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-display text-4xl font-semibold text-emerald">Shop not found</h1>
        <p className="mt-3 text-charcoal/65">This shop may have closed or been suspended by JAYVA.</p>
        <Link to="/products" className="btn-primary mt-7">Browse all products</Link>
      </div>
    );
  }

  const toggleFollow = () => {
    let list = [];
    try { list = JSON.parse(localStorage.getItem('jayva:followedShops') || '[]'); } catch { list = []; }
    const next = following ? list.filter((s) => s !== slug) : [...list, slug];
    localStorage.setItem('jayva:followedShops', JSON.stringify(next));
    setFollowing(!following);
    showToast(following ? `Unfollowed ${shop.name}.` : `Following ${shop.name} — new products will find you.`);
  };

  return (
    <div>
      <section className="relative overflow-hidden bg-emerald text-ivory">
        {shop.banner && (
          <img src={shop.banner} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        )}
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-6 text-left">
            <div className="flex min-w-0 flex-wrap items-center gap-4 sm:gap-5">
              {shop.logo
                ? <img src={shop.logo} alt={`${shop.name} logo`} className="h-16 w-16 shrink-0 rounded-3xl object-cover shadow-lift sm:h-20 sm:w-20" />
                : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-3xl sm:h-20 sm:w-20 bg-brass font-display text-4xl font-bold text-emerald-deep shadow-lift">{shop.name.charAt(0).toUpperCase()}</span>}
              <div>
                <h1 className="flex flex-wrap items-center gap-2 break-words font-display text-3xl font-semibold sm:text-5xl">
                  {shop.name}
                  {shop.verified && <BadgeCheck className="h-7 w-7 shrink-0 text-brass" aria-label="Verified shop" />}
                </h1>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ivory/80">
                  <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-brass" /> {shop.city}</span>
                  {shop.rating > 0 && <span className="flex items-center gap-1.5"><Stars rating={shop.rating} /> ({Number(shop.reviews || 0).toLocaleString()} reviews)</span>}
                  <span>{Number(shop.followers || 0).toLocaleString()} followers</span>
                </p>
              </div>
            </div>
            <button onClick={toggleFollow} className={following ? 'btn-ghost !border-brass' : 'btn-brass'}>
              <Heart className={`h-4 w-4 ${following ? 'fill-terracotta text-terracotta' : ''}`} />
              {following ? 'Following' : 'Follow shop'}
            </button>
          </div>
          <p className="mt-6 max-w-2xl text-left leading-relaxed text-ivory/80">{shop.description}</p>
          {shop.status === 'pending' && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-brass/20 px-4 py-2 text-sm font-semibold text-brass">
              <Timer className="h-4 w-4" /> This shop is awaiting JAYVA Admin approval — products go live after approval.
            </p>
          )}
          {shop.vacationMode && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-brass/20 px-4 py-2 text-sm font-semibold text-brass">
              <Timer className="h-4 w-4" /> This shop is on vacation — products will return soon.
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <SectionHeading eyebrow="Shop products" title={`From ${shop.name}`} />
        <ProductGrid products={shopProducts} emptyMessage={shop.status === 'pending' ? 'Products will appear here after Admin approves this shop.' : 'No products listed yet.'} />
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 pb-16 sm:px-6 md:grid-cols-3">
        {[
          { icon: Truck, title: 'Delivery', text: shop.deliveryPolicy || '2–4 working days' },
          { icon: RotateCcw, title: 'Returns', text: shop.returnsPolicy || '7 days from delivery for damaged or incorrect items' },
          { icon: ShieldCheck, title: 'JAYVA protection', text: 'Cash on delivery and JAYVA buyer protection on every order from this shop.' },
        ].map((c) => (
          <article key={c.title} className="min-w-0 rounded-3xl bg-white p-5 text-left shadow-card sm:p-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage text-emerald"><c.icon className="h-5 w-5 shrink-0" /></span>
            <h3 className="mt-4 break-words font-display text-xl font-semibold leading-snug text-emerald">{c.title}</h3>
            <p className="mt-1.5 break-words text-sm leading-relaxed text-charcoal/65">{c.text}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
