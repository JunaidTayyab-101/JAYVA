import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, BadgeCheck, RotateCcw, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import ProductCard, { ProductGrid, SectionHeading } from '../components/ProductCard.jsx';
import { formatPKR } from '../lib/api.js';
import { activeFlashSale } from '../lib/deals.js';
import { organicCompare } from '../lib/promo.js';

export default function Home() {
  const { settings, products, categories, recent, bySlug, stockOf } = useStore();
  const threshold = formatPKR(settings.freeDeliveryOver ?? 5000);
  const { hash } = useLocation();
  const [clock, setClock] = useState(Date.now);
  const { flashSaleStartsAt, flashSaleEndsAt } = settings;
  useEffect(() => {
    let timer;
    const update = () => {
      clearTimeout(timer);
      const now = Date.now();
      setClock(now);
      const boundary = [flashSaleStartsAt, flashSaleEndsAt].map(value => Date.parse(value || ''))
        .filter(time => time > now).sort((a, b) => a - b)[0];
      if (boundary) timer = setTimeout(update, Math.min(boundary - now, 2147483647));
    };
    update();
    window.addEventListener('focus', update);
    return () => { clearTimeout(timer); window.removeEventListener('focus', update); };
  }, [flashSaleStartsAt, flashSaleEndsAt]);
  const sale = activeFlashSale(settings, clock);
  const saleActive = Boolean(sale);
  useEffect(() => {
    if (hash === '#flash-deals') {
      const t = setTimeout(() => document.getElementById('flash-deals')?.scrollIntoView(), 60);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [hash]);
  const { deals, featured, trending } = useMemo(() => {
    const ranked = [...products].sort(organicCompare(stockOf));
    const deals = saleActive
      ? ranked.filter(product => product.deal && stockOf(product) > 0 && product.oldPrice > product.price).slice(0, 4)
      : [];
    const used = new Set(deals.map((product) => product.slug));
    const featured = ranked.filter((product) => product.featured && !used.has(product.slug)).slice(0, 8);
    featured.forEach((product) => used.add(product.slug));
    const trending = ranked.filter((product) => product.trending && !used.has(product.slug))
      .sort((a, b) => Number(stockOf(a) <= 0) - Number(stockOf(b) <= 0) || (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0))
      .slice(0, 8);
    return { deals, featured, trending };
  }, [products, stockOf, saleActive]);
  const recentProducts = recent.map((slug) => bySlug[slug]).filter(Boolean).slice(0, 4);
  const heroMain = deals[0] ?? featured.find(product => stockOf(product) > 0);

  return (
    <div>
      {/* HERO — left-aligned text, collage on the right */}
      <section className="mx-auto grid max-w-7xl items-center gap-5 px-4 pb-7 pt-6 sm:px-6 lg:grid-cols-2 lg:gap-10 lg:py-10">
        <div className="text-left">
          <span className="chip"><Sparkles className="h-3.5 w-3.5" /> Pakistan's premium marketplace</span>
          <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-emerald sm:text-[42px]">
            Everything you love, one marketplace.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-charcoal/75 sm:text-base">
            Shop electronics, fashion, home and more with cash on delivery across Pakistan.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/products" className="btn-primary !rounded-lg">Shop now <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/categories" className="btn-ghost !rounded-lg">Explore categories</Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-charcoal/70">
            <span className="flex min-w-0 items-center gap-2"><Truck className="h-4 w-4 shrink-0 text-emerald" /> <span className="min-w-0 break-words">Free delivery from {threshold}</span></span>
            <span className="flex min-w-0 items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-emerald" /> <span className="min-w-0 break-words">Cash on delivery</span></span>
            <span className="flex min-w-0 items-center gap-2"><RotateCcw className="h-4 w-4 shrink-0 text-emerald" /> <span className="min-w-0 break-words">Seller return terms</span></span>
          </div>
        </div>
        {heroMain && (
          <Link to={'/product/' + heroMain.slug} className="group grid min-w-0 grid-cols-[5rem_minmax(0,1fr)] items-center gap-3 overflow-hidden rounded-2xl border border-emerald/15 bg-white p-3 shadow-card lg:grid-cols-[1.2fr_1fr] lg:gap-5">
            <img src={heroMain.image} alt="" className="aspect-square w-full rounded-xl bg-sage object-cover lg:aspect-[4/3]" />
            <div className="min-w-0 py-1">
              <p className="text-xs font-semibold text-bronze">{saleActive && deals.length ? "Flash sale" : "Featured product"}</p>
              <p className="mt-1 break-words font-display text-base font-semibold leading-tight text-emerald group-hover:underline lg:text-2xl">{heroMain.name}</p>
              <p className="mt-2 flex flex-wrap gap-x-2 text-sm font-semibold text-emerald">{formatPKR(heroMain.price)}
                {heroMain.oldPrice > heroMain.price && <span className="font-medium text-charcoal/65 line-through">{formatPKR(heroMain.oldPrice)}</span>}
              </p>
            </div>
          </Link>
        )}
      </section>

      {/* CATEGORIES — equal-height tiles */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <SectionHeading eyebrow="Browse" title="Shop by Category" action={<Link to="/categories" className="btn-ghost !px-5 !py-2.5">All categories <ArrowRight className="h-4 w-4" /></Link>} />
        <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:gap-5 lg:grid-cols-4">
          {categories.map((c) => (
            <Link key={c.slug} to={`/products?category=${c.slug}`} className="group flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-card transition motion-safe:hover:-translate-y-0.5 hover:shadow-lift">
              <div className="h-20 shrink-0 overflow-hidden sm:h-24 bg-sage">
                <img src={c.image} alt={c.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105"  />
              </div>
              <div className="flex flex-1 flex-col p-3">
                <h3 className="line-clamp-1 font-display text-lg font-semibold text-emerald">{c.name}</h3>

              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* FLASH DEALS */}
      {deals.length > 0 && <section id="flash-deals" className="mt-10 scroll-mt-36 bg-emerald py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-semibold text-ivory sm:text-4xl">Flash Deals</h2>
              <p className="mt-2 text-sm text-ivory">Ends <time dateTime={new Date(sale.endsAt).toISOString()}>
                {new Intl.DateTimeFormat('en-PK', { timeZone: 'Asia/Karachi', dateStyle: 'medium', timeStyle: 'short' }).format(sale.endsAt)} PKT
              </time></p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:gap-5 lg:grid-cols-4">
            {deals.map((p) => <div key={p.slug} className="h-full"><ProductCard product={p} /></div>)}
          </div>
        </div>
      </section>}

      {/* FEATURED */}
      {featured.length > 0 && <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <SectionHeading eyebrow="Hand-picked" title="Featured Products" action={<Link to="/products" className="btn-ghost !px-5 !py-2.5">View all <ArrowRight className="h-4 w-4" /></Link>} />
        <ProductGrid products={featured} />
      </section>}

      {/* PROMO BAND */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="rounded-2xl bg-sage p-5 sm:flex sm:items-center sm:justify-between sm:gap-6 sm:p-8">
          <div className="text-left">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald">Quality checked</p>
            <h2 className="mt-2 font-display text-2xl font-semibold leading-tight text-emerald sm:text-3xl">Honest prices, delivered to your door</h2>
            <p className="mt-2 max-w-xl text-sm text-charcoal/75">Every product is quality-checked before dispatch, with cash on delivery and free delivery on orders from {threshold}.</p>

          </div>
          <Link to="/products" className="btn-primary mt-4 shrink-0 sm:mt-0">Start shopping <ArrowRight className="h-4 w-4" /></Link>
        </div>
      </section>

      {/* TRENDING */}
      {trending.length > 0 && <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <SectionHeading title="Trending Now" action={<Link to="/products?sort=rating" className="btn-ghost !px-5 !py-2.5">Top rated <ArrowRight className="h-4 w-4" /></Link>} />
        <ProductGrid products={trending} />
      </section>}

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
            [Truck, 'Fast nationwide delivery', 'Check the product page for the seller’s delivery estimate.'],
            [ShieldCheck, 'Cash on delivery', 'Pay the courier in cash when your order arrives.'],
            [BadgeCheck, 'Quality checked', 'Every product is checked before dispatch, with honest stock and real PKR prices.'],
            [RotateCcw, 'Seller return terms', 'Check the product page for return eligibility and the return window before ordering.'],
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
