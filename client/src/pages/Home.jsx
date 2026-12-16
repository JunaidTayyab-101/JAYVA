import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BadgeCheck, RotateCcw, ShieldCheck, Sparkles, Truck, Zap } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import ProductCard, { ProductGrid, SectionHeading } from '../components/ProductCard.jsx';
import { SearchBar } from '../components/Layout.jsx';
import { formatPKR } from '../lib/api.js';
import { rankCompare } from '../lib/promo.js';

function useCountdown() {
  const [left, setLeft] = useState('');
  useEffect(() => {
    const tick = () => {
      const end = new Date(); end.setHours(23, 59, 59, 999);
      const ms = Math.max(0, end - Date.now());
      const h = Math.floor(ms / 3.6e6), m = Math.floor((ms % 3.6e6) / 6e4), s = Math.floor((ms % 6e4) / 1000);
      setLeft(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return left;
}

export default function Home() {
  const { products, categories, recent, bySlug, stockOf } = useStore();
  const { hash } = useLocation();
  const countdown = useCountdown();
  useEffect(() => {
    if (hash === '#flash-deals') {
      const t = setTimeout(() => document.getElementById('flash-deals')?.scrollIntoView({ behavior: 'smooth' }), 60);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [hash]);
  // Homepage sections rank by promoted percent too (sold-out never on top).
  const featured = useMemo(() => products.filter((p) => p.featured).sort(rankCompare(stockOf)).slice(0, 8), [products, stockOf]);
  const trending = useMemo(() => products.filter((p) => p.trending).sort(rankCompare(stockOf)).slice(0, 8), [products, stockOf]);
  const deals = useMemo(() => products.filter((p) => p.deal).sort(rankCompare(stockOf)).slice(0, 4), [products, stockOf]);
  const recentProducts = recent.map((s) => bySlug[s]).filter(Boolean).slice(0, 4);
  const heroMain = products[0];
  const heroSide = products[4];

  return (
    <div>
      {/* HERO — left-aligned text, collage on the right */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 lg:grid-cols-2 lg:pt-16">
        <div className="text-left">
          <span className="chip"><Sparkles className="h-3.5 w-3.5" /> Pakistan's premium marketplace</span>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.05] text-emerald sm:text-6xl">
            Everything you love,<br />one <span className="text-brass">beautiful</span> marketplace.
          </h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-charcoal/70">
            Electronics, fashion, home, beauty, sports and more — quality-checked products, honest PKR prices and secure online payment, delivered anywhere in Pakistan.
          </p>
          <SearchBar className="mt-7 max-w-lg" />
          <div className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-charcoal/70">
            <span className="flex min-w-0 items-center gap-2"><Truck className="h-4 w-4 shrink-0 text-emerald" /> <span className="min-w-0 break-words">Free delivery over Rs. 5,000</span></span>
            <span className="flex min-w-0 items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald" /> <span className="min-w-0 break-words">Online Payment</span></span>
            <span className="flex min-w-0 items-center gap-2"><RotateCcw className="h-4 w-4 shrink-0 text-emerald" /> <span className="min-w-0 break-words">7-day easy returns</span></span>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-xl">
          <div className="overflow-hidden rounded-[2rem] shadow-lift">
            <img src={heroMain?.image} alt={heroMain?.name} className="aspect-[4/3] w-full object-cover" />
          </div>
          <div className="absolute -bottom-8 -left-2 w-44 overflow-hidden rounded-3xl border-4 border-ivory shadow-lift sm:-left-8 sm:w-56">
            <img src={heroSide?.image} alt={heroSide?.name} className="aspect-square w-full object-cover" />
          </div>
          {heroMain && (
            <Link to={`/product/${heroMain.slug}`} className="absolute -right-1 top-5 rounded-2xl bg-white px-4 py-3 shadow-lift transition hover:-translate-y-0.5 sm:right-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-terracotta">Deal of the day</p>
              <p className="mt-0.5 text-sm font-bold text-emerald">{formatPKR(heroMain.price)} <span className="font-medium text-charcoal/45 line-through">{formatPKR(heroMain.oldPrice)}</span></p>
            </Link>
          )}
        </div>
      </section>

      {/* CATEGORIES — equal-height tiles */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <SectionHeading eyebrow="Browse" title="Shop by Category" action={<Link to="/categories" className="btn-ghost !px-5 !py-2.5">All categories <ArrowRight className="h-4 w-4" /></Link>} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:gap-5 lg:grid-cols-4">
          {categories.map((c) => (
            <Link key={c.slug} to={`/products?category=${c.slug}`} className="group flex h-full flex-col overflow-hidden rounded-3xl bg-white shadow-card transition hover:-translate-y-1 hover:shadow-lift">
              <div className="aspect-[16/10] shrink-0 overflow-hidden bg-sage">
                <img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" onError={(e) => { e.currentTarget.src = `https://picsum.photos/seed/${c.slug}/800/500`; }} />
              </div>
              <div className="flex flex-1 flex-col p-4">
                <h3 className="line-clamp-1 font-display text-lg font-semibold text-emerald">{c.name}</h3>
                <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm text-charcoal/60">{c.tagline}</p>
                <span className="mt-auto flex items-center gap-1.5 pt-3 text-sm font-semibold text-brass">Shop now <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* FLASH DEALS */}
      <section id="flash-deals" className="mt-10 scroll-mt-36 bg-emerald py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brass"><Zap className="h-4 w-4" /> Limited time</p>
              <h2 className="mt-1.5 font-display text-3xl font-semibold text-ivory sm:text-4xl">Flash Deals</h2>
            </div>
            <div className="rounded-2xl bg-emerald-deep px-5 py-3 text-center">
              <p className="text-[11px] font-bold uppercase tracking-widest text-ivory/60">Ends in</p>
              <p className="font-mono text-2xl font-bold tabular-nums text-brass">{countdown}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:gap-5 lg:grid-cols-4">
            {deals.map((p) => <div key={p.slug} className="h-full"><ProductCard product={p} /></div>)}
          </div>
        </div>
      </section>

      {/* FEATURED */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading eyebrow="Hand-picked" title="Featured Products" action={<Link to="/products" className="btn-ghost !px-5 !py-2.5">View all <ArrowRight className="h-4 w-4" /></Link>} />
        <ProductGrid products={featured} />
      </section>

      {/* PROMO BAND */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid overflow-hidden rounded-[2rem] bg-sage lg:grid-cols-2">
          <div className="p-8 text-left sm:p-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald">Quality checked</p>
            <h2 className="mt-3 font-display text-4xl font-semibold leading-tight text-emerald">Honest prices, delivered to your door</h2>
            <p className="mt-4 max-w-md text-charcoal/70">Every product is quality-checked before dispatch, with secure online payment and free delivery on orders over Rs. 5,000.</p>
            <Link to="/products" className="btn-primary mt-7">Start shopping <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="relative min-h-64">
            <img src={products[12]?.image} alt={products[12]?.name} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
          </div>
        </div>
      </section>

      {/* TRENDING */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <SectionHeading eyebrow="Most loved" title="Trending Now" action={<Link to="/products?sort=rating" className="btn-ghost !px-5 !py-2.5">Top rated <ArrowRight className="h-4 w-4" /></Link>} />
        <ProductGrid products={trending} />
      </section>

      {/* RECENTLY VIEWED */}
      {recentProducts.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
          <SectionHeading eyebrow="Pick up where you left off" title="Recently Viewed" />
          <ProductGrid products={recentProducts} />
        </section>
      )}

      {/* WHY CHOOSE */}
      <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6">
        <SectionHeading eyebrow="The JAYVA promise" title="Why Choose JAYVA" />
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {[
            [Truck, 'Fast nationwide delivery', 'Dispatched in 1–2 days, delivered in 2–4 working days across Pakistan. Free over Rs. 5,000.'],
            [ShieldCheck, 'Secure online payment', 'Pay by debit or credit card at checkout. Test mode is on for now, so no real charge is made.'],
            [BadgeCheck, 'Quality checked', 'Every product is checked before dispatch, with honest stock and real PKR prices.'],
            [RotateCcw, '7-day easy returns', 'Changed your mind? Return within 7 days for a refund or exchange, no questions asked.'],
          ].map(([Icon, title, text]) => (
            <div key={title} className="flex h-full min-w-0 flex-col rounded-3xl bg-white p-5 shadow-card sm:p-6">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sage text-emerald"><Icon className="h-6 w-6 shrink-0" /></span>
              <h3 className="mt-4 break-words font-display text-xl font-semibold leading-snug text-emerald">{title}</h3>
              <p className="mt-2 break-words text-sm leading-relaxed text-charcoal/65">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
